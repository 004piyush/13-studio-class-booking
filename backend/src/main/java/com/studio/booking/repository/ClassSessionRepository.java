package com.studio.booking.repository;

import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, Long>, JpaSpecificationExecutor<ClassSession> {

    /**
     * Acquires a row-level PESSIMISTIC_WRITE lock on the ClassSession record.
     * Used within @Transactional booking and cancellation operations to serialize
     * capacity calculations and waitlist promotions, preventing race conditions.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT cs FROM ClassSession cs WHERE cs.id = :id")
    Optional<ClassSession> findByIdWithLock(@Param("id") Long id);

    List<ClassSession> findBySessionDateAndDeletedFalse(LocalDate sessionDate);

    List<ClassSession> findBySessionDateBetweenAndDeletedFalseOrderBySessionDateAscStartTimeAsc(LocalDate startDate, LocalDate endDate);

    long countBySessionDateBetweenAndDeletedFalse(LocalDate startDate, LocalDate endDate);

    @Query("SELECT DISTINCT cs FROM ClassSession cs LEFT JOIN cs.coInstructors ci " +
           "WHERE cs.deleted = false AND (cs.primaryInstructor = :instructor OR ci = :instructor) " +
           "AND cs.sessionDate BETWEEN :startDate AND :endDate " +
           "ORDER BY cs.sessionDate ASC, cs.startTime ASC")
    List<ClassSession> findSessionsForInstructorInDateRange(
            @Param("instructor") User instructor,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT (COUNT(cs) > 0) FROM ClassSession cs LEFT JOIN cs.coInstructors ci " +
           "WHERE cs.id = :sessionId AND cs.deleted = false AND (cs.primaryInstructor.id = :userId OR ci.id = :userId)")
    boolean isUserInstructorOfSession(@Param("sessionId") Long sessionId, @Param("userId") Long userId);

    List<ClassSession> findByRoomAndSessionDate(String room, LocalDate sessionDate);

    @Query("SELECT DISTINCT cs FROM ClassSession cs " +
           "JOIN FETCH cs.studioClass " +
           "JOIN FETCH cs.primaryInstructor " +
           "LEFT JOIN FETCH cs.coInstructors " +
           "WHERE cs.deleted = false AND cs.sessionDate >= :today " +
           "ORDER BY cs.sessionDate ASC, cs.startTime ASC")
    List<ClassSession> findSessionsFromDateWithDetails(@Param("today") LocalDate today);
}
