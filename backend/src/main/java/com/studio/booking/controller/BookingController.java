package com.studio.booking.controller;

import com.studio.booking.dto.booking.*;
import com.studio.booking.entity.BookingStatus;
import com.studio.booking.security.CustomUserDetails;
import com.studio.booking.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<Page<BookingPageItemDto>> listBookings(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) Long classId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size,
            @RequestParam(defaultValue = "createdAt,desc") String sort
    ) {
        return ResponseEntity.ok(bookingService.searchBookings(search, status, classId, page, size, sort));
    }

    @PostMapping
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<BookingResponse> createBooking(
            @Valid @RequestBody CreateBookingRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        BookingResponse response = bookingService.createBooking(request, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/{id}/notes")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<BookingHistoryResponse> addBookingNote(
            @PathVariable Long id,
            @Valid @RequestBody AddBookingNoteRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        BookingHistoryResponse response = bookingService.addBookingNote(id, request, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<BookingResponse> cancelBooking(
            @PathVariable Long id,
            @RequestBody(required = false) CancelBookingRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        BookingResponse response = bookingService.cancelBooking(id, request, currentUser);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{id}/attendance")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<BookingResponse> markAttendance(
            @PathVariable Long id,
            @Valid @RequestBody MarkAttendanceRequest request,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        BookingResponse response = bookingService.markAttendance(id, request, currentUser);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<BookingResponse> getBookingById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        BookingResponse response = bookingService.getBookingById(id, currentUser);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<BookingHistoryResponse>> getBookingHistory(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        List<BookingHistoryResponse> history = bookingService.getBookingHistory(id, currentUser);
        return ResponseEntity.ok(history);
    }

    @GetMapping("/audit-log")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<List<BookingHistoryResponse>> getAuditLog() {
        List<BookingHistoryResponse> auditLog = bookingService.getAuditLog();
        return ResponseEntity.ok(auditLog);
    }
}
