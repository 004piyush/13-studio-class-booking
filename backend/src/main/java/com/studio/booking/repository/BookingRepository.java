package com.studio.booking.repository;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    List<Booking> findByClassSessionIdAndStatusOrderByCreatedAtAsc(Long classSessionId, BookingStatus status);

    long countByClassSessionIdAndStatus(Long classSessionId, BookingStatus status);

    List<Booking> findByClassSessionId(Long classSessionId);

    List<Booking> findByClassSessionIdOrderByCreatedAtAsc(Long classSessionId);

    List<Booking> findByMemberId(Long memberId);

    @Query("SELECT (COUNT(b) > 0) FROM Booking b " +
           "WHERE b.classSession.id = :classSessionId " +
           "AND b.member.id = :memberId " +
           "AND b.status IN :statuses")
    boolean existsByClassSessionIdAndMemberIdAndStatusIn(
            @Param("classSessionId") Long classSessionId,
            @Param("memberId") Long memberId,
            @Param("statuses") Collection<BookingStatus> statuses
    );

    boolean existsByClassSessionIdAndStatusIn(Long classSessionId, Collection<BookingStatus> statuses);

    Optional<Booking> findByClassSessionIdAndMemberIdAndStatusIn(
            Long classSessionId,
            Long memberId,
            Collection<BookingStatus> statuses
    );

    /**
     * Retrieves the earliest waitlisted booking for a session to execute FIFO waitlist promotion.
     */
    Optional<Booking> findFirstByClassSessionIdAndStatusOrderByCreatedAtAsc(Long classSessionId, BookingStatus status);

    @Query("SELECT MAX(b.waitlistPosition) FROM Booking b WHERE b.classSession.id = :sessionId AND b.status = com.studio.booking.entity.BookingStatus.WAITLISTED")
    Integer findMaxWaitlistPositionByClassSessionId(@Param("sessionId") Long sessionId);

    List<Booking> findByClassSessionIdAndStatusOrderByWaitlistPositionAscCreatedAtAsc(Long classSessionId, BookingStatus status);

    @Query("SELECT b FROM Booking b WHERE b.classSession.id = :sessionId " +
           "ORDER BY CASE b.status " +
           "  WHEN com.studio.booking.entity.BookingStatus.BOOKED THEN 1 " +
           "  WHEN com.studio.booking.entity.BookingStatus.WAITLISTED THEN 2 " +
           "  WHEN com.studio.booking.entity.BookingStatus.ATTENDED THEN 3 " +
           "  WHEN com.studio.booking.entity.BookingStatus.NO_SHOW THEN 4 " +
           "  WHEN com.studio.booking.entity.BookingStatus.CANCELLED THEN 5 " +
           "  ELSE 6 END ASC, " +
           "COALESCE(b.waitlistPosition, 999999) ASC, b.createdAt ASC")
    List<Booking> findBookingsForSessionOrdered(@Param("sessionId") Long sessionId);

    @Query("SELECT b.classSession.id, b.status, COUNT(b) FROM Booking b " +
           "WHERE b.classSession.id IN :sessionIds AND b.status IN :statuses " +
           "GROUP BY b.classSession.id, b.status")
    List<Object[]> countBookingsBySessionIdsAndStatuses(
            @Param("sessionIds") Collection<Long> sessionIds,
            @Param("statuses") Collection<BookingStatus> statuses
    );

    @Query("SELECT b.status, COUNT(b) FROM Booking b GROUP BY b.status")
    List<Object[]> countBookingsByStatus();

    @Query("SELECT sc.id, sc.title, b.status, COUNT(b) " +
           "FROM Booking b JOIN b.classSession cs JOIN cs.studioClass sc " +
           "GROUP BY sc.id, sc.title, b.status")
    List<Object[]> countBookingsGroupedByClassAndStatus();

    @Query("SELECT cs.sessionDate, b.status, COUNT(b) " +
           "FROM Booking b JOIN b.classSession cs " +
           "WHERE cs.sessionDate BETWEEN :startDate AND :endDate " +
           "AND b.status IN :statuses " +
           "GROUP BY cs.sessionDate, b.status")
    List<Object[]> countSettledBookingsBySessionDateBetween(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("statuses") Collection<BookingStatus> statuses
    );
}
