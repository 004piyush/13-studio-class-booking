package com.studio.booking.repository;

import com.studio.booking.entity.Member;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface MemberRepository extends JpaRepository<Member, Long>, JpaSpecificationExecutor<Member> {

    Optional<Member> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    long countByMembershipExpiryDateGreaterThanEqual(LocalDate date);

    /**
     * Fetches members whose membership expires within the 7-day warning window [today, threshold]
     * and whose alert has not been dismissed for their current membership expiry date.
     * When a member renews and their membershipExpiryDate is extended, this query automatically
     * surfaces their upcoming expiration once it enters the new 7-day window.
     */
    @Query("SELECT m FROM Member m WHERE m.membershipExpiryDate BETWEEN :today AND :threshold " +
           "AND (m.dismissedForExpiryDate IS NULL OR m.dismissedForExpiryDate != m.membershipExpiryDate) " +
           "ORDER BY m.membershipExpiryDate ASC, m.name ASC")
    List<Member> findExpiringMembersWithActiveAlerts(
            @Param("today") LocalDate today,
            @Param("threshold") LocalDate threshold
    );
}
