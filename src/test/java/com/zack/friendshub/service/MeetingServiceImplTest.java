package com.zack.friendshub.service;

import com.zack.friendshub.dto.request.MeetingRequestDto;
import com.zack.friendshub.dto.response.meeting.MeetingResponseDto;
import com.zack.friendshub.enums.MeetingRole;
import com.zack.friendshub.enums.MeetingStatus;
import com.zack.friendshub.enums.Role;
import com.zack.friendshub.exception.SelfMeetingRequestException;
import com.zack.friendshub.mapper.MeetingMapper;
import com.zack.friendshub.model.Meeting;
import com.zack.friendshub.model.MeetingParticipant;
import com.zack.friendshub.model.User;
import com.zack.friendshub.repository.*;
import com.zack.friendshub.security.UserPrincipal;
import com.zack.friendshub.service.impl.MeetingServiceImpl;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.Month;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class MeetingServiceImplTest {

    @Mock
    private UserRepo userRepo;
    @Mock
    private FriendshipRepo friendshipRepo;
    @Mock
    private AvailabilityRepo availabilityRepo;
    @Mock
    private MeetingRepo meetingRepo;
    @Mock
    private MeetingParticipantRepo meetingParticipantRepo;
    @Mock
    private MeetingMapper meetingMapper;

    @InjectMocks
    private MeetingServiceImpl meetingService;

    @Test
    public void sendMeetingRequest_ThrowsSelfMeetingRequestException_WhenSendingToSelf() {
        User user = new User();
        user.setUsername("test");
        user.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(user);

        LocalDateTime startTime = LocalDateTime.of(2020, Month.JANUARY, 1, 12, 0, 0);
        LocalDateTime endTime = LocalDateTime.of(2020, Month.JANUARY, 1, 15, 0, 0);

        MeetingRequestDto dto = new MeetingRequestDto(List.of("test"), startTime, endTime, "Test title");

        SelfMeetingRequestException exception = assertThrows(
                SelfMeetingRequestException.class,
                () -> meetingService.sendMeetingRequest(dto, userPrincipal)
        );

        assertEquals("User cannot send meeting request to self", exception.getMessage());
        verifyNoInteractions(meetingRepo);
    }

    @Test
    public void sendMeetingRequest_ThrowsIllegalArgumentException_WhenStartTimeIsAfterEndTime() {
        User user = new User();
        user.setUsername("test");
        user.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(user);

        LocalDateTime startTime = LocalDateTime.of(2020, Month.JANUARY, 1, 16, 0, 0);
        LocalDateTime endTime = LocalDateTime.of(2020, Month.JANUARY, 1, 15, 0, 0);

        MeetingRequestDto dto = new MeetingRequestDto(List.of("other"), startTime, endTime, "Test title");

        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> meetingService.sendMeetingRequest(dto, userPrincipal)
        );

        assertEquals("Start time cannot be after end time", exception.getMessage());
    }

    @Test
    public void sendMeetingRequest_ThrowsEntityNotFoundException_WhenRequesterNotFound() {
        User user = new User();
        user.setId(1L);
        user.setUsername("requester");
        user.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(user);

        MeetingRequestDto dto = new MeetingRequestDto(List.of("other"), LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1), "Title");

        when(userRepo.findById(1L)).thenReturn(Optional.empty());

        EntityNotFoundException exception = assertThrows(
                EntityNotFoundException.class,
                () -> meetingService.sendMeetingRequest(dto, userPrincipal)
        );

        assertEquals("Requester not found", exception.getMessage());
    }

    @Test
    public void sendMeetingRequest_ThrowsEntityNotFoundException_WhenParticipantNotFound() {
        User requester = new User();
        requester.setId(1L);
        requester.setUsername("requester");
        requester.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(requester);

        MeetingRequestDto dto = new MeetingRequestDto(List.of("other"), LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1), "Title");

        when(userRepo.findById(1L)).thenReturn(Optional.of(requester));
        when(userRepo.findAllByUsernameIn(List.of("other"))).thenReturn(Collections.emptyList());

        EntityNotFoundException exception = assertThrows(
                EntityNotFoundException.class,
                () -> meetingService.sendMeetingRequest(dto, userPrincipal)
        );

        assertEquals("One or more participants not found", exception.getMessage());
    }

    @Test
    public void sendMeetingRequest_ThrowsIllegalStateException_WhenNotFriends() {
        User requester = new User();
        requester.setId(1L);
        requester.setUsername("requester");
        requester.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(requester);

        User participant = new User();
        participant.setId(2L);
        participant.setUsername("other");

        MeetingRequestDto dto = new MeetingRequestDto(List.of("other"), LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(1), "Title");

        when(userRepo.findById(1L)).thenReturn(Optional.of(requester));
        when(userRepo.findAllByUsernameIn(List.of("other"))).thenReturn(List.of(participant));
        when(friendshipRepo.existsBetweenUsers(1L, 2L)).thenReturn(false);

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> meetingService.sendMeetingRequest(dto, userPrincipal)
        );

        assertTrue(exception.getMessage().contains("You can send meeting requests only to friends"));
    }

    @Test
    public void sendMeetingRequest_Success() {
        User requester = new User();
        requester.setId(1L);
        requester.setUsername("requester");
        requester.setRole(Role.USER);
        UserPrincipal userPrincipal = new UserPrincipal(requester);

        User participant = new User();
        participant.setId(2L);
        participant.setUsername("other");

        LocalDateTime start = LocalDateTime.now().plusDays(1);
        LocalDateTime end = start.plusHours(1);

        MeetingRequestDto dto = new MeetingRequestDto(List.of("other"), start, end, "Title");

        when(userRepo.findById(1L)).thenReturn(Optional.of(requester));
        when(userRepo.findAllByUsernameIn(List.of("other"))).thenReturn(List.of(participant));
        when(friendshipRepo.existsBetweenUsers(1L, 2L)).thenReturn(true);

        Meeting savedMeeting = Meeting.builder().id(10L).organizerId(1L).title("Title").build();
        when(meetingRepo.save(any(Meeting.class))).thenReturn(savedMeeting);

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(eq(savedMeeting), eq(requester), anyList())).thenReturn(expectedResponse);

        MeetingResponseDto actualResponse = meetingService.sendMeetingRequest(dto, userPrincipal);

        assertEquals(expectedResponse, actualResponse);
        verify(meetingParticipantRepo, times(1)).saveAll(anyList());
    }

    @Test
    public void acceptMeetingRequest_ThrowsEntityNotFoundException_WhenMeetingNotFound() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        when(meetingRepo.findById(100L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class, () -> meetingService.acceptMeetingRequest(100L, currentUser));
    }

    @Test
    public void acceptMeetingRequest_ThrowsEntityNotFoundException_WhenParticipantNotFound() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(new Meeting()));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class, () -> meetingService.acceptMeetingRequest(100L, currentUser));
    }

    @Test
    public void acceptMeetingRequest_ThrowsIllegalStateException_WhenAlreadyAccepted() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setStatus(MeetingStatus.ACCEPTED);

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(new Meeting()));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));

        assertThrows(IllegalStateException.class, () -> meetingService.acceptMeetingRequest(100L, currentUser));
    }

    @Test
    public void acceptMeetingRequest_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(2L);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setStatus(MeetingStatus.PENDING);

        User organizer = new User();

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(meeting));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));
        when(userRepo.findById(2L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        MeetingResponseDto actualResponse = meetingService.acceptMeetingRequest(100L, currentUser);

        assertEquals(expectedResponse, actualResponse);
        assertEquals(MeetingStatus.ACCEPTED, participant.getStatus());
        verify(meetingParticipantRepo, times(1)).save(participant);
    }

    @Test
    public void declineMeetingRequest_ThrowsIllegalStateException_WhenAlreadyDeclined() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setStatus(MeetingStatus.DECLINED);

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(new Meeting()));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));

        assertThrows(IllegalStateException.class, () -> meetingService.declineMeetingRequest(100L, currentUser));
    }

    @Test
    public void declineMeetingRequest_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(2L);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setStatus(MeetingStatus.PENDING);

        User organizer = new User();

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(meeting));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));
        when(userRepo.findById(2L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        MeetingResponseDto actualResponse = meetingService.declineMeetingRequest(100L, currentUser);

        assertEquals(expectedResponse, actualResponse);
        assertEquals(MeetingStatus.DECLINED, participant.getStatus());
        verify(meetingParticipantRepo, times(1)).save(participant);
    }

    @Test
    public void cancelMeetingRequest_ThrowsIllegalStateException_WhenNotOrganizer() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setRole(MeetingRole.GUEST);

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(new Meeting()));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));

        assertThrows(IllegalStateException.class, () -> meetingService.cancelMeetingRequest(100L, currentUser));
    }

    @Test
    public void cancelMeetingRequest_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setRole(MeetingRole.ORGANIZER);

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(meeting));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));

        meetingService.cancelMeetingRequest(100L, currentUser);

        verify(meetingRepo, times(1)).delete(meeting);
    }

    @Test
    public void getMeetingById_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(2L);

        MeetingParticipant participant = new MeetingParticipant();
        User organizer = new User();

        when(meetingRepo.findById(100L)).thenReturn(Optional.of(meeting));
        when(meetingParticipantRepo.findByMeetingIdAndUserId(100L, 1L)).thenReturn(Optional.of(participant));
        when(userRepo.findById(2L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        MeetingResponseDto actualResponse = meetingService.getMeetingById(100L, currentUser);

        assertEquals(expectedResponse, actualResponse);
    }

    @Test
    public void getPendingMeetings_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(2L);

        MeetingParticipant participant = new MeetingParticipant();
        participant.setMeeting(meeting);

        User organizer = new User();

        when(meetingParticipantRepo.findAllByUserIdAndStatus(1L, MeetingStatus.PENDING)).thenReturn(List.of(participant));
        when(userRepo.findById(2L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        List<MeetingResponseDto> actualResponse = meetingService.getPendingMeetings(currentUser);

        assertEquals(1, actualResponse.size());
        assertEquals(expectedResponse, actualResponse.get(0));
    }

    @Test
    public void getOutgoingMeetings_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(1L);

        User organizer = new User();
        MeetingParticipant participant = new MeetingParticipant();

        when(meetingRepo.findAllByOrganizerId(1L)).thenReturn(List.of(meeting));
        when(userRepo.findById(1L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        List<MeetingResponseDto> actualResponse = meetingService.getOutgoingMeetings(currentUser);

        assertEquals(1, actualResponse.size());
        assertEquals(expectedResponse, actualResponse.get(0));
    }

    @Test
    public void getUserMeetings_Success() {
        User user = new User();
        user.setId(1L);
        user.setRole(Role.USER);
        UserPrincipal currentUser = new UserPrincipal(user);

        Meeting meeting = new Meeting();
        meeting.setId(100L);
        meeting.setOrganizerId(2L);

        User organizer = new User();
        MeetingParticipant participant = new MeetingParticipant();

        when(meetingRepo.findAllUserMeetings(1L)).thenReturn(List.of(meeting));
        when(userRepo.findById(2L)).thenReturn(Optional.of(organizer));
        when(meetingParticipantRepo.findAllByMeetingId(100L)).thenReturn(List.of(participant));

        MeetingResponseDto expectedResponse = mock(MeetingResponseDto.class);
        when(meetingMapper.toResponse(meeting, organizer, List.of(participant))).thenReturn(expectedResponse);

        List<MeetingResponseDto> actualResponse = meetingService.getUserMeetings(currentUser);

        assertEquals(1, actualResponse.size());
        assertEquals(expectedResponse, actualResponse.get(0));
    }
}