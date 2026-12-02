package com.studio.booking.controller;

import com.studio.booking.dto.booking.BookingResponse;
import com.studio.booking.dto.session.CreateSessionRequest;
import com.studio.booking.dto.session.RecurringSessionRequest;
import com.studio.booking.dto.session.RecurringSessionResult;
import com.studio.booking.dto.session.SessionResponse;
import com.studio.booking.dto.session.UpdateSessionRequest;
import com.studio.booking.security.CustomUserDetails;
import com.studio.booking.service.BookingService;
import com.studio.booking.service.ClassSessionService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/sessions")
public class ClassSessionController {

    private final ClassSessionService classSessionService;
    private final BookingService bookingService;

    public ClassSessionController(ClassSessionService classSessionService, BookingService bookingService) {
        this.classSessionService = classSessionService;
        this.bookingService = bookingService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<SessionResponse>> getSessions(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) Long instructorId,
            @RequestParam(required = false) String discipline,
            @RequestParam(required = false) Boolean onlyAvailable,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        List<SessionResponse> sessions = classSessionService.getSessions(
                date, from, to, classId, instructorId, discipline, onlyAvailable, currentUser
        );
        return ResponseEntity.ok(sessions);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<SessionResponse> getSessionById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        SessionResponse response = classSessionService.getSessionById(id, currentUser);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}/bookings")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<BookingResponse>> getSessionBookings(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        List<BookingResponse> bookings = bookingService.getBookingsForSession(id, currentUser);
        return ResponseEntity.ok(bookings);
    }

    @GetMapping("/{id}/attendance/export")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<byte[]> exportSessionAttendanceCsv(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        byte[] csvBytes = classSessionService.exportAttendanceCsv(id, currentUser);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv; charset=UTF-8"));
        headers.setContentDisposition(
                ContentDisposition.attachment().filename("session-" + id + "-attendance.csv").build()
        );
        return new ResponseEntity<>(csvBytes, headers, HttpStatus.OK);
    }

    @PostMapping
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<SessionResponse> createSession(
            @Valid @RequestBody CreateSessionRequest request
    ) {
        SessionResponse response = classSessionService.createSession(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/recurring")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<RecurringSessionResult> createRecurringSessions(
            @Valid @RequestBody RecurringSessionRequest request
    ) {
        RecurringSessionResult result = classSessionService.createRecurringSessions(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<SessionResponse> updateSession(
            @PathVariable Long id,
            @Valid @RequestBody UpdateSessionRequest request
    ) {
        SessionResponse response = classSessionService.updateSession(id, request);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<Void> deleteSession(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        classSessionService.deleteSession(id, currentUser);
        return ResponseEntity.noContent().build();
    }
}
