package com.studio.booking.repository;

import com.studio.booking.entity.BookingHistory;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Append-only repository for BookingHistory.
 * By extending org.springframework.data.repository.Repository directly rather than JpaRepository,
 * no delete or update methods (such as delete, deleteById, deleteAll) are exposed or supported.
 */
@org.springframework.stereotype.Repository
public interface BookingHistoryRepository extends Repository<BookingHistory, Long> {

    BookingHistory save(BookingHistory bookingHistory);

    <S extends BookingHistory> Iterable<S> saveAll(Iterable<S> entities);

    Optional<BookingHistory> findById(Long id);

    List<BookingHistory> findAll();

    List<BookingHistory> findAllByOrderByCreatedAtDesc();

    List<BookingHistory> findByBookingIdOrderByCreatedAtAsc(Long bookingId);

    List<BookingHistory> findByBookingIdOrderByCreatedAtDesc(Long bookingId);
}
