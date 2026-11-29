package com.studio.booking.controller;

import com.studio.booking.dto.studio.CreateStudioClassRequest;
import com.studio.booking.dto.studio.StudioClassResponse;
import com.studio.booking.dto.studio.UpdateStudioClassRequest;
import com.studio.booking.service.StudioClassService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/classes")
public class StudioClassController {

    private final StudioClassService studioClassService;

    public StudioClassController(StudioClassService studioClassService) {
        this.studioClassService = studioClassService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<List<StudioClassResponse>> getAllClasses(
            @RequestParam(name = "includeArchived", defaultValue = "false") boolean includeArchived
    ) {
        List<StudioClassResponse> classes = studioClassService.getAllClasses(includeArchived);
        return ResponseEntity.ok(classes);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'INSTRUCTOR')")
    public ResponseEntity<StudioClassResponse> getClassById(@PathVariable Long id) {
        StudioClassResponse response = studioClassService.getClassById(id);
        return ResponseEntity.ok(response);
    }

    @PostMapping
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<StudioClassResponse> createClass(
            @Valid @RequestBody CreateStudioClassRequest request
    ) {
        StudioClassResponse created = studioClassService.createClass(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<StudioClassResponse> updateClass(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStudioClassRequest request
    ) {
        StudioClassResponse updated = studioClassService.updateClass(id, request);
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/{id}/archive")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<StudioClassResponse> archiveClass(@PathVariable Long id) {
        StudioClassResponse archived = studioClassService.setArchived(id, true);
        return ResponseEntity.ok(archived);
    }

    @PatchMapping("/{id}/unarchive")
    @PreAuthorize("hasRole('STAFF')")
    public ResponseEntity<StudioClassResponse> unarchiveClass(@PathVariable Long id) {
        StudioClassResponse unarchived = studioClassService.setArchived(id, false);
        return ResponseEntity.ok(unarchived);
    }
}
