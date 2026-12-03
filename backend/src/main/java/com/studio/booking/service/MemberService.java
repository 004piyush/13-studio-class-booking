package com.studio.booking.service;

import com.studio.booking.dto.member.CreateMemberRequest;
import com.studio.booking.dto.member.MemberResponse;
import com.studio.booking.dto.member.MembershipStatus;
import com.studio.booking.dto.member.RenewMembershipRequest;
import com.studio.booking.dto.member.UpdateMemberRequest;
import com.studio.booking.entity.Member;
import com.studio.booking.repository.MemberRepository;
import com.studio.booking.repository.MemberSpecifications;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;
    private final StudioClockService studioClockService;

    public MemberService(MemberRepository memberRepository, StudioClockService studioClockService) {
        this.memberRepository = memberRepository;
        this.studioClockService = studioClockService;
    }

    public List<MemberResponse> getMembers(String search, MembershipStatus status) {
        LocalDate today = studioClockService.today();
        LocalDate threshold = today.plusDays(MemberResponse.EXPIRING_WINDOW_DAYS);

        Specification<Member> spec = MemberSpecifications.withFilters(search, status, today, threshold);
        Sort sort = Sort.by(Sort.Order.asc("name"), Sort.Order.asc("id"));

        return memberRepository.findAll(spec, sort).stream()
                .map(member -> MemberResponse.fromEntity(member, today))
                .toList();
    }

    public MemberResponse getMemberById(Long id) {
        Member member = findMemberOrThrow(id);
        return MemberResponse.fromEntity(member, studioClockService.today());
    }

    @Transactional
    public MemberResponse createMember(CreateMemberRequest request) {
        LocalDate today = studioClockService.today();
        String normalizedEmail = request.email().trim().toLowerCase();

        if (memberRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A member with email '" + normalizedEmail + "' already exists"
            );
        }

        if (request.membershipExpiryDate().isBefore(today)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Membership expiry date cannot be in the past"
            );
        }

        Member member = new Member(
                request.name().trim(),
                normalizedEmail,
                normalizePhone(request.phone()),
                request.membershipExpiryDate()
        );

        Member saved = memberRepository.save(member);
        return MemberResponse.fromEntity(saved, today);
    }

    @Transactional
    public MemberResponse updateMember(Long id, UpdateMemberRequest request) {
        LocalDate today = studioClockService.today();
        Member member = findMemberOrThrow(id);
        String normalizedEmail = request.email().trim().toLowerCase();

        if (memberRepository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A member with email '" + normalizedEmail + "' already exists"
            );
        }

        // Allow preserving an already-expired date when editing profile fields, but reject setting a new past date
        if (!request.membershipExpiryDate().equals(member.getMembershipExpiryDate())
                && request.membershipExpiryDate().isBefore(today)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Membership expiry date cannot be set to a past date"
            );
        }

        member.setName(request.name().trim());
        member.setEmail(normalizedEmail);
        member.setPhone(normalizePhone(request.phone()));
        member.setMembershipExpiryDate(request.membershipExpiryDate());

        Member updated = memberRepository.save(member);
        return MemberResponse.fromEntity(updated, today);
    }

    @Transactional
    public MemberResponse renewMembership(Long id, RenewMembershipRequest request) {
        if (request == null || (request.newExpiryDate() == null && request.monthsToAdd() == null)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide either newExpiryDate or monthsToAdd to renew membership"
            );
        }
        if (request.newExpiryDate() != null && request.monthsToAdd() != null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide either newExpiryDate or monthsToAdd, not both"
            );
        }

        LocalDate today = studioClockService.today();
        Member member = findMemberOrThrow(id);
        LocalDate targetExpiry;

        if (request.newExpiryDate() != null) {
            targetExpiry = request.newExpiryDate();
            if (!targetExpiry.isAfter(today)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Renewed membership expiry date must be in the future"
                );
            }
        } else {
            int months = request.monthsToAdd();
            if (months < 1 || months > 120) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Months to add must be between 1 and 120"
                );
            }
            // Preserve remaining days when renewing early; start from today when already expired
            LocalDate baseDate = member.getMembershipExpiryDate().isAfter(today)
                    ? member.getMembershipExpiryDate()
                    : today;
            targetExpiry = baseDate.plusMonths(months);
        }

        // Do not manually reset dismissedForExpiryDate: advancing membershipExpiryDate causes
        // dismissed_for_expiry_date != membership_expiry_date naturally once the new 7-day window arrives
        member.setMembershipExpiryDate(targetExpiry);

        Member updated = memberRepository.save(member);
        return MemberResponse.fromEntity(updated, today);
    }

    public List<MemberResponse> getExpiringAlerts() {
        LocalDate today = studioClockService.today();
        LocalDate threshold = today.plusDays(MemberResponse.EXPIRING_WINDOW_DAYS);

        return memberRepository.findExpiringMembersWithActiveAlerts(today, threshold).stream()
                .map(member -> MemberResponse.fromEntity(member, today))
                .toList();
    }

    @Transactional
    public MemberResponse dismissExpiryAlert(Long id) {
        Member member = findMemberOrThrow(id);
        // Bind dismissal to the current expiry date rather than a mutable boolean flag
        member.setDismissedForExpiryDate(member.getMembershipExpiryDate());
        Member saved = memberRepository.save(member);
        return MemberResponse.fromEntity(saved, studioClockService.today());
    }

    private Member findMemberOrThrow(Long id) {
        return memberRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Member not found with id: " + id));
    }

    private String normalizePhone(String phone) {
        if (phone == null || phone.isBlank()) {
            return null;
        }
        return phone.trim();
    }
}