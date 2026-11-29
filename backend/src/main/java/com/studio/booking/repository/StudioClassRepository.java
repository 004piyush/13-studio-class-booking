package com.studio.booking.repository;

import com.studio.booking.entity.StudioClass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudioClassRepository extends JpaRepository<StudioClass, Long> {

    Optional<StudioClass> findByTitle(String title);

    boolean existsByTitle(String title);

    List<StudioClass> findByArchivedFalse();

    List<StudioClass> findByArchived(boolean archived);
}
