package com.studio.booking.repository;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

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

    Optional<Booking> findByClassSessionIdAndMemberIdAndStatusIn(
            Long classSessionId,
            Long memberId,
            Collection<BookingStatus> statuses
    );

    /**
     * Retrieves the earliest waitlisted booking for a session to execute FIFO waitlist promotion.
     */
    Optional<Booking> findFirstByClassSessionIdAndStatusOrderByCreatedAtAsc(Long classSessionId, BookingStatus status);

    @Query("SELECT b.classSession.id, b.status, COUNT(b) FROM Booking b " +
           "WHERE b.classSession.id IN :sessionIds AND b.status IN :statuses " +
           "GROUP BY b.classSession.id, b.status")
    List<Object[]> countBookingsBySessionIdsAndStatuses(
            @Param("sessionIds") Collection<Long> sessionIds,
            @Param("statuses") Collection<BookingStatus> statuses
    );
}
