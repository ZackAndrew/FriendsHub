package com.zack.friendshub.service;

import com.zack.friendshub.enums.Role;
import com.zack.friendshub.enums.UserStatus;
import com.zack.friendshub.model.Notification;
import com.zack.friendshub.model.User;
import com.zack.friendshub.repository.NotificationRepo;
import com.zack.friendshub.repository.UserRepo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Experiment helper: saves one user and one notification marked with the label.
 * Deliberately has no @Transactional, so it joins the caller's transaction.
 */
@Component
@RequiredArgsConstructor
public class TxRows {
    private final UserRepo userRepo;
    private final NotificationRepo notificationRepo;

    public void save(String label) {
        User user = userRepo.save(User.builder()
                .username(label)
                .name(label)
                .email(label + "@exp.test")
                .role(Role.USER)
                .status(UserStatus.ACTIVATED)
                .dateOfRegistration(LocalDateTime.now())
                .build());

        notificationRepo.save(Notification.builder()
                .user(user)
                .message(label)
                .isRead(false)
                .createdAt(LocalDateTime.now())
                .build());
    }
}
