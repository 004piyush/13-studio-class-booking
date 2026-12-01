package com.studio.booking.controller;

import com.studio.booking.dto.member.CreateMemberRequest;
import com.studio.booking.dto.member.MemberResponse;
import com.studio.booking.dto.member.MembershipStatus;
import com.studio.booking.dto.member.RenewMembershipRequest;
import com.studio.booking.dto.member.UpdateMemberRequest;
import com.studio.booking.service.MemberService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberService memberService;

    public MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<MemberResponse>> getMembers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) MembershipStatus status
    ) {
        return ResponseEntity.ok(memberService.getMembers(search, status));
    }

    @GetMapping("/expiring-alerts")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<List<MemberResponse>> getExpiringAlerts() {
        return ResponseEntity.ok(memberService.getExpiringAlerts());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<MemberResponse> getMemberById(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.getMemberById(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<MemberResponse> createMember(@Valid @RequestBody CreateMemberRequest request) {
        MemberResponse created = memberService.createMember(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<MemberResponse> updateMember(
            @PathVariable Long id,
            @Valid @RequestBody UpdateMemberRequest request
    ) {
        return ResponseEntity.ok(memberService.updateMember(id, request));
    }

    @PatchMapping("/{id}/renew")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<MemberResponse> renewMembership(
            @PathVariable Long id,
            @Valid @RequestBody RenewMembershipRequest request
    ) {
        return ResponseEntity.ok(memberService.renewMembership(id, request));
    }

    @PatchMapping("/{id}/dismiss-expiry-alert")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<MemberResponse> dismissExpiryAlert(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.dismissExpiryAlert(id));
    }
}
