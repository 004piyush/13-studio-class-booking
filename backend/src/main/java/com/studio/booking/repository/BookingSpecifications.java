package com.studio.booking.repository;

import com.studio.booking.entity.Booking;
import com.studio.booking.entity.BookingStatus;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public final class BookingSpecifications {

    private BookingSpecifications() {
    }

    public static Specification<Booking> withFilters(
            String search,
            BookingStatus status,
            Long classId
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                Predicate matchMemberName = cb.like(cb.lower(root.get("member").get("name")), pattern);
                Predicate matchMemberEmail = cb.like(cb.lower(root.get("member").get("email")), pattern);
                Predicate matchClassTitle = cb.like(
                        cb.lower(root.get("classSession").get("studioClass").get("title")),
                        pattern
                );
                predicates.add(cb.or(matchMemberName, matchMemberEmail, matchClassTitle));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (classId != null) {
                predicates.add(cb.equal(root.get("classSession").get("studioClass").get("id"), classId));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
