package com.ctd.demo.admin;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/investigations")
public class InvestigationController {
    private final InvestigationService investigations;

    public InvestigationController(InvestigationService investigations) { this.investigations = investigations; }

    @GetMapping("/people")
    public ResponseEntity<AdminService.Page<AdminService.Person>> people(Authentication auth, HttpServletRequest request,
            @RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int offset) {
        return privateResponse(investigations.people(auth.getName(), request.getSession(false), q, offset));
    }

    @PostMapping("/cases")
    public ResponseEntity<InvestigationService.CaseId> open(Authentication auth, HttpServletRequest request,
            @RequestBody InvestigationService.OpenCase body) {
        return privateResponse(investigations.open(auth.getName(), request.getSession(false), body));
    }

    @GetMapping("/cases/{caseId}/conversations")
    public ResponseEntity<AdminService.Page<InvestigationService.Conversation>> conversations(Authentication auth,
            HttpServletRequest request, @PathVariable UUID caseId, @RequestParam(defaultValue = "0") int offset) {
        return privateResponse(investigations.conversations(auth.getName(), request.getSession(false), caseId, offset));
    }

    @GetMapping("/cases/{caseId}/conversations/{conversation}/messages")
    public ResponseEntity<InvestigationService.Transcript> transcript(Authentication auth, HttpServletRequest request,
            @PathVariable UUID caseId, @PathVariable UUID conversation, @RequestParam(required = false) Long before) {
        return privateResponse(investigations.transcript(auth.getName(), request.getSession(false), caseId, conversation, before));
    }

    private static <T> ResponseEntity<T> privateResponse(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
