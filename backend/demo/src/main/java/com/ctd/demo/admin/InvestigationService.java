package com.ctd.demo.admin;

import com.ctd.demo.auth.LoginOrchestrationService;
import com.ctd.demo.user.AppUser;
import com.ctd.demo.user.UserRepository;
import jakarta.servlet.http.HttpSession;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Case-scoped review of retained data. Regular chat visibility filters are intentionally not used here. */
@Service
@Transactional
public class InvestigationService {
    private static final int PAGE_SIZE = 50;
    private static final String VISIBLE_TO_SUBJECT = """
            (m.sender_id=:subject OR EXISTS (
                SELECT 1 FROM chat_members cm
                WHERE cm.conversation_id=m.conversation_id AND cm.user_id=:subject
                  AND m.sent_at>=cm.joined_at AND (cm.left_at IS NULL OR m.sent_at<cm.left_at)
            ) OR EXISTS (
                SELECT 1 FROM chat_membership_periods p
                WHERE p.conversation_id=m.conversation_id AND p.user_id=:subject
                  AND m.sent_at>=p.joined_at AND m.sent_at<p.left_at
            ))
            """;
    private final NamedParameterJdbcTemplate db;
    private final AdminService admin;
    private final UserRepository users;

    public InvestigationService(NamedParameterJdbcTemplate db, AdminService admin, UserRepository users) {
        this.db = db;
        this.admin = admin;
        this.users = users;
    }

    public record OpenCase(UUID subjectId, String reference, String reason, LocalDate from, LocalDate through) { }
    public record CaseId(UUID id) { }
    public record Conversation(UUID id, String name, String type) { }
    public record Attachment(String filename, String uploader, long size, Instant uploadedAt, Instant expiresAt,
                             Instant deletedAt) { }
    public record Message(UUID id, long sequence, String sender, String username, String text, Instant sentAt,
                          Instant editedAt, Instant unsentAt, List<Attachment> attachments) { }
    public record Transcript(List<Message> items, Long nextBefore) { }
    private record Scope(UUID subject, Timestamp from, Timestamp until) { }

    public AdminService.Page<AdminService.Person> people(String username, HttpSession session, String query, int offset) {
        var actor = investigator(username, session);
        var found = admin.people(username, session, query, offset);
        admin.audit(actor, null, "INVESTIGATION_USER_SEARCH", null);
        return found;
    }

    public CaseId open(String username, HttpSession session, OpenCase request) {
        var actor = investigator(username, session);
        if (request.subjectId() == null || request.from() == null || request.through() == null
                || request.from().isAfter(request.through()) || request.from().getYear() < 1
                || request.through().getYear() > 9999)
            throw new AdminRejected(HttpStatus.BAD_REQUEST, "INVALID_CASE", "Select a user and a valid date range.");
        String reference = required(request.reference(), 80, "Enter a case reference of up to 80 characters.");
        String reason = required(request.reason(), 500, "Enter a reason of up to 500 characters.");
        var subject = users.findById(request.subjectId()).orElseThrow(InvestigationService::notFound);
        UUID id = UUID.randomUUID();
        db.update("""
                INSERT INTO investigation_cases(id,investigator_id,subject_id,case_reference,reason,starts_at,ends_at,created_at)
                VALUES (:id,:actor,:subject,:reference,:reason,:from,:until,:now)
                """, new MapSqlParameterSource("id", id).addValue("actor", actor.getId()).addValue("subject", subject.getId())
                .addValue("reference", reference).addValue("reason", reason).addValue("from", midnight(request.from()))
                .addValue("until", midnight(request.through().plusDays(1))).addValue("now", Timestamp.from(Instant.now())));
        admin.audit(actor, subject, "INVESTIGATION_CASE_OPENED", "Case " + id);
        return new CaseId(id);
    }

    public AdminService.Page<Conversation> conversations(String username, HttpSession session, UUID caseId, int offset) {
        var actor = investigator(username, session);
        var scope = scope(actor, caseId);
        var rows = db.query("""
                SELECT c.id,c.type,COALESCE(c.name, (
                    SELECT u.display_name FROM chat_members cm JOIN app_users u ON u.id=cm.user_id
                    WHERE cm.conversation_id=c.id AND cm.user_id<>:subject ORDER BY u.id LIMIT 1
                ), 'Direct conversation') AS display_name
                FROM chat_conversations c
                WHERE EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id=c.id
                  AND m.sent_at>=:from AND m.sent_at<:until AND
                """ + VISIBLE_TO_SUBJECT + ") ORDER BY c.id LIMIT :limit OFFSET :offset",
                parameters(scope).addValue("limit", PAGE_SIZE + 1).addValue("offset", Math.max(0, offset)),
                (rs, n) -> new Conversation(rs.getObject("id", UUID.class), rs.getString("display_name"), rs.getString("type")));
        audit(actor, scope, "INVESTIGATION_CONVERSATIONS_READ", "Case " + caseId + ", offset " + offset);
        return new AdminService.Page<>(List.copyOf(rows.subList(0, Math.min(PAGE_SIZE, rows.size()))), rows.size() > PAGE_SIZE);
    }

    public Transcript transcript(String username, HttpSession session, UUID caseId, UUID conversation, Long before) {
        var actor = investigator(username, session);
        var scope = scope(actor, caseId);
        if (before != null && before <= 0)
            throw new AdminRejected(HttpStatus.BAD_REQUEST, "INVALID_CURSOR", "Choose a valid transcript page.");
        var parameters = parameters(scope).addValue("conversation", conversation).addValue("limit", PAGE_SIZE + 1);
        String cursor = before == null ? "" : "AND m.sequence<:before ";
        if (before != null) parameters.addValue("before", before);
        var rows = db.query("""
                SELECT m.id,m.sequence,u.display_name,u.username,m.body,m.sent_at,m.edited_at,m.deleted_at
                FROM chat_messages m JOIN app_users u ON u.id=m.sender_id
                WHERE m.conversation_id=:conversation AND m.sent_at>=:from AND m.sent_at<:until AND
                """ + VISIBLE_TO_SUBJECT + cursor + "ORDER BY m.sequence DESC LIMIT :limit", parameters,
                (rs, n) -> new Message(rs.getObject("id", UUID.class), rs.getLong("sequence"),
                        rs.getString("display_name"), rs.getString("username"), rs.getString("body"),
                        rs.getTimestamp("sent_at").toInstant(), instant(rs.getTimestamp("edited_at")),
                        instant(rs.getTimestamp("deleted_at")), List.of()));
        if (rows.isEmpty() && before == null) throw notFound();
        var page = rows.subList(0, Math.min(PAGE_SIZE, rows.size()));
        var attachments = attachments(page.stream().map(Message::id).toList());
        var items = page.stream().map(m -> new Message(m.id(), m.sequence(), m.sender(), m.username(), m.text(),
                m.sentAt(), m.editedAt(), m.unsentAt(), List.copyOf(attachments.getOrDefault(m.id(), List.of())))).toList();
        audit(actor, scope, "INVESTIGATION_TRANSCRIPT_READ",
                "Case " + caseId + ", conversation " + conversation + (before == null ? "" : ", before " + before));
        return new Transcript(items, rows.size() > PAGE_SIZE ? page.getLast().sequence() : null);
    }

    private HashMap<UUID, List<Attachment>> attachments(List<UUID> ids) {
        var result = new HashMap<UUID, List<Attachment>>();
        if (!ids.isEmpty()) db.query("""
                SELECT f.message_id,f.original_name,u.username,f.size_bytes,f.created_at,f.expires_at,f.deleted_at
                FROM chat_files f JOIN app_users u ON u.id=f.uploader_id
                WHERE f.message_id IN (:ids) ORDER BY f.message_id,f.file_order
                """, new MapSqlParameterSource("ids", ids), rs -> {
            var message = rs.getObject("message_id", UUID.class);
            result.computeIfAbsent(message, ignored -> new ArrayList<>()).add(new Attachment(
                    rs.getString("original_name"), rs.getString("username"), rs.getLong("size_bytes"),
                    rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("expires_at").toInstant(),
                    instant(rs.getTimestamp("deleted_at"))));
        });
        return result;
    }

    private AppUser investigator(String username, HttpSession session) {
        var actor = admin.administrator(username, session);
        if (!actor.isGlobalAdministrator() || !actor.isInvestigator() || !Boolean.TRUE.equals(session.getAttribute(LoginOrchestrationService.INVESTIGATOR_SESSION)))
            throw new AdminRejected(HttpStatus.FORBIDDEN, "INVESTIGATOR_REQUIRED", "Investigator access is required.");
        return actor;
    }

    private Scope scope(AppUser actor, UUID caseId) {
        return db.query("SELECT subject_id,starts_at,ends_at FROM investigation_cases WHERE id=:id AND investigator_id=:actor",
                new MapSqlParameterSource("id", caseId).addValue("actor", actor.getId()),
                (rs, n) -> new Scope(rs.getObject("subject_id", UUID.class), rs.getTimestamp("starts_at"),
                        rs.getTimestamp("ends_at"))).stream().findFirst().orElseThrow(InvestigationService::notFound);
    }

    private void audit(AppUser actor, Scope scope, String action, String detail) {
        admin.audit(actor, users.findById(scope.subject()).orElseThrow(InvestigationService::notFound), action, detail);
    }

    private static MapSqlParameterSource parameters(Scope scope) {
        return new MapSqlParameterSource("subject", scope.subject())
                .addValue("from", scope.from()).addValue("until", scope.until());
    }

    private static String required(String value, int max, String message) {
        String clean = value == null ? "" : value.strip();
        if (clean.isEmpty() || clean.length() > max)
            throw new AdminRejected(HttpStatus.BAD_REQUEST, "INVALID_CASE", message);
        return clean;
    }

    private static Timestamp midnight(LocalDate date) {
        return Timestamp.from(date.atStartOfDay().toInstant(ZoneOffset.UTC));
    }

    private static Instant instant(Timestamp timestamp) { return timestamp == null ? null : timestamp.toInstant(); }

    private static AdminRejected notFound() {
        return new AdminRejected(HttpStatus.NOT_FOUND, "INVESTIGATION_NOT_FOUND", "No matching case, user or conversation.");
    }
}
