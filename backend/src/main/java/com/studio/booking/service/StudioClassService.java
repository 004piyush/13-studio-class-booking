package com.studio.booking.service;

import com.studio.booking.dto.studio.CreateStudioClassRequest;
import com.studio.booking.dto.studio.StudioClassResponse;
import com.studio.booking.dto.studio.UpdateStudioClassRequest;
import com.studio.booking.entity.StudioClass;
import com.studio.booking.repository.StudioClassRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class StudioClassService {

    private final StudioClassRepository studioClassRepository;

    public StudioClassService(StudioClassRepository studioClassRepository) {
        this.studioClassRepository = studioClassRepository;
    }

    public List<StudioClassResponse> getAllClasses(boolean includeArchived) {
        List<StudioClass> classes = includeArchived
                ? studioClassRepository.findAllByOrderByTitleAsc()
                : studioClassRepository.findByArchivedFalseOrderByTitleAsc();

        return classes.stream()
                .map(StudioClassResponse::fromEntity)
                .toList();
    }

    public StudioClassResponse getClassById(Long id) {
        StudioClass studioClass = findClassOrThrow(id);
        return StudioClassResponse.fromEntity(studioClass);
    }

    @Transactional
    public StudioClassResponse createClass(CreateStudioClassRequest request) {
        validatePositiveDimensions(request.defaultDurationMinutes(), request.defaultCapacity());

        if (studioClassRepository.existsByTitleIgnoreCase(request.title().trim())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A studio class with title '" + request.title().trim() + "' already exists"
            );
        }

        StudioClass studioClass = new StudioClass(
                request.title().trim(),
                request.description(),
                request.discipline().trim(),
                request.defaultDurationMinutes(),
                request.defaultCapacity()
        );

        StudioClass saved = studioClassRepository.save(studioClass);
        return StudioClassResponse.fromEntity(saved);
    }

    @Transactional
    public StudioClassResponse updateClass(Long id, UpdateStudioClassRequest request) {
        validatePositiveDimensions(request.defaultDurationMinutes(), request.defaultCapacity());

        StudioClass studioClass = findClassOrThrow(id);

        if (studioClassRepository.existsByTitleIgnoreCaseAndIdNot(request.title().trim(), id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A studio class with title '" + request.title().trim() + "' already exists"
            );
        }

        studioClass.setTitle(request.title().trim());
        studioClass.setDescription(request.description());
        studioClass.setDiscipline(request.discipline().trim());
        studioClass.setDefaultDurationMinutes(request.defaultDurationMinutes());
        studioClass.setDefaultCapacity(request.defaultCapacity());

        StudioClass updated = studioClassRepository.save(studioClass);
        return StudioClassResponse.fromEntity(updated);
    }

    @Transactional
    public StudioClassResponse setArchived(Long id, boolean archived) {
        StudioClass studioClass = findClassOrThrow(id);
        studioClass.setArchived(archived);
        StudioClass saved = studioClassRepository.save(studioClass);
        return StudioClassResponse.fromEntity(saved);
    }

    private StudioClass findClassOrThrow(Long id) {
        return studioClassRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Studio class not found with id: " + id));
    }

    private void validatePositiveDimensions(Integer duration, Integer capacity) {
        if (duration == null || duration <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Default duration must be greater than 0");
        }
        if (capacity == null || capacity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Default capacity must be greater than 0");
        }
    }
}
