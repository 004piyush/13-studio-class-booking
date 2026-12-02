package com.studio.booking.controller;

import com.studio.booking.dto.auth.CreateInstructorRequest;
import com.studio.booking.dto.auth.InstructorSummaryDto;
import com.studio.booking.service.InstructorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final InstructorService instructorService;

    public UserController(InstructorService instructorService) {
        this.instructorService = instructorService;
    }

    @GetMapping("/instructors")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<InstructorSummaryDto>> getInstructors() {
        return ResponseEntity.ok(instructorService.getInstructorSummaries());
    }

    @PostMapping("/instructors")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<InstructorSummaryDto> createInstructor(
            @Valid @RequestBody CreateInstructorRequest request
    ) {
        InstructorSummaryDto created = instructorService.createInstructor(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
