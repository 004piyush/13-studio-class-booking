package com.studio.booking.repository;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.User;
import jakarta.persistence.criteria.*;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public final class ClassSessionSpecifications {

    private ClassSessionSpecifications() {
    }

    public static Specification<ClassSession> withFilters(
            LocalDate date,
            LocalDate from,
            LocalDate to,
            Long classId,
            Long instructorId,
            String discipline,
            Boolean onlyAvailable
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isFalse(root.get("deleted")));

            if (date != null) {
                predicates.add(cb.equal(root.get("sessionDate"), date));
            } else {
                if (from != null) {
                    predicates.add(cb.greaterThanOrEqualTo(root.get("sessionDate"), from));
                }
                if (to != null) {
                    predicates.add(cb.lessThanOrEqualTo(root.get("sessionDate"), to));
                }
            }

            if (classId != null) {
                predicates.add(cb.equal(root.get("studioClass").get("id"), classId));
            }

            if (discipline != null && !discipline.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("studioClass").get("discipline")), discipline.trim().toLowerCase()));
            }

            if (instructorId != null) {
                Predicate isPrimary = cb.equal(root.get("primaryInstructor").get("id"), instructorId);
                Join<ClassSession, User> coInstructorsJoin = root.join("coInstructors", JoinType.LEFT);
                Predicate isCoInstructor = cb.equal(coInstructorsJoin.get("id"), instructorId);
                predicates.add(cb.or(isPrimary, isCoInstructor));
                query.distinct(true);
            }

            if (Boolean.TRUE.equals(onlyAvailable)) {
                Subquery<Long> subquery = query.subquery(Long.class);
                Root<Booking> bookingRoot = subquery.from(Booking.class);
                subquery.select(cb.count(bookingRoot));
                subquery.where(
                        cb.equal(bookingRoot.get("classSession"), root),
                        cb.equal(bookingRoot.get("status"), BookingStatus.BOOKED)
                );
                predicates.add(cb.lessThan(subquery, root.get("capacity")));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
