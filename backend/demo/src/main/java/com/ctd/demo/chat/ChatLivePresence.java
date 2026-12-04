package com.ctd.demo.chat;

import com.ctd.demo.user.UserDirectoryRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Tracks acknowledged listeners in the shared database so all replicas see the same presence. */
@Component
public class ChatLivePresence {
    static final long LEASE_MILLIS = 45_000;
    private final JdbcTemplate db;
    private final UserDirectoryRepository directory;
    private final ApplicationEventPublisher events;

    public ChatLivePresence(JdbcTemplate db, UserDirectoryRepository directory, ApplicationEventPublisher events) {
        this.db = db;
        this.directory = directory;
        this.events = events;
    }

    @Transactional
    public void acknowledge(String socketId, UUID user, long now, boolean newlyListening) {
        var expires = Timestamp.from(Instant.ofEpochMilli(now + LEASE_MILLIS));
        if (db.update("UPDATE chat_live_presence SET expires_at=? WHERE socket_id=?", expires, socketId) == 0)
            db.update("INSERT INTO chat_live_presence(socket_id,user_id,expires_at) VALUES (?,?,?)", socketId, user, expires);
        if (newlyListening) events.publishEvent(new ChatChanged(directory.findContactUsernames(user)));
    }

    @Transactional
    public void disconnect(String socketId, UUID user) {
        if (db.update("DELETE FROM chat_live_presence WHERE socket_id=?", socketId) > 0)
            events.publishEvent(new ChatChanged(directory.findContactUsernames(user)));
    }

    @Scheduled(fixedDelay = 60_000)
    public void pruneExpired() {
        db.update("DELETE FROM chat_live_presence WHERE expires_at <= CURRENT_TIMESTAMP");
    }
}
