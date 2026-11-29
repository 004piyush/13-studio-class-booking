package com.studio.booking.dto.studio;

import com.studio.booking.entity.StudioClass;

import java.time.LocalDateTime;

public record StudioClassResponse(
        Long id,
        String title,
        String description,
        String discipline,
        Integer defaultDurationMinutes,
        Integer defaultCapacity,
        boolean archived,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static StudioClassResponse fromEntity(StudioClass studioClass) {
        if (studioClass == null) {
            return null;
        }
        return new StudioClassResponse(
                studioClass.getId(),
                studioClass.getTitle(),
                studioClass.getDescription(),
                studioClass.getDiscipline(),
                studioClass.getDefaultDurationMinutes(),
                studioClass.getDefaultCapacity(),
                studioClass.isArchived(),
                studioClass.getCreatedAt(),
                studioClass.getUpdatedAt()
        );
    }
}
