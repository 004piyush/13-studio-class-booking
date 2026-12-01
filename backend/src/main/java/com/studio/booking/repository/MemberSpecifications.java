package com.studio.booking.repository;

import com.studio.booking.dto.member.MembershipStatus;
import com.studio.booking.entity.Member;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public final class MemberSpecifications {

    private MemberSpecifications() {
    }

    public static Specification<Member> withFilters(
            String search,
            MembershipStatus status,
            LocalDate today,
            LocalDate expiringThreshold
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                Predicate nameMatch = cb.like(cb.lower(root.get("name")), pattern);
                Predicate emailMatch = cb.like(cb.lower(root.get("email")), pattern);
                Predicate phoneMatch = cb.like(cb.lower(cb.coalesce(root.get("phone"), "")), pattern);
                predicates.add(cb.or(nameMatch, emailMatch, phoneMatch));
            }

            if (status != null) {
                switch (status) {
                    case EXPIRED -> predicates.add(cb.lessThan(root.get("membershipExpiryDate"), today));
                    case EXPIRING_SOON -> predicates.add(cb.between(root.get("membershipExpiryDate"), today, expiringThreshold));
                    case ACTIVE -> predicates.add(cb.greaterThan(root.get("membershipExpiryDate"), expiringThreshold));
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
