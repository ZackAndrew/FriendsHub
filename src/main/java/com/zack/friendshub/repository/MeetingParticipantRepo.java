package com.zack.friendshub.repository;

import com.zack.friendshub.enums.MeetingStatus;
import com.zack.friendshub.model.MeetingParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MeetingParticipantRepo extends JpaRepository<MeetingParticipant, Long> {
    Optional<MeetingParticipant> findByMeetingIdAndUserId(Long meetingId, Long userId);

    List<MeetingParticipant> findAllByMeetingId(Long meetingId);

    List<MeetingParticipant> findAllByUserIdAndStatus(Long id, MeetingStatus meetingStatus);
}
