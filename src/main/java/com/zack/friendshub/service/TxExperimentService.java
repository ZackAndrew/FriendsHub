package com.zack.friendshub.service;

import com.zack.friendshub.model.User;
import com.zack.friendshub.repository.UserRepo;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;

/**
 * Experiment 1: which exceptions make @Transactional roll back.
 * Every method saves one user + one notification, then ends in a different way.
 * The class itself is not transactional on purpose.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TxExperimentService {
    private final TxRows rows;
    private final TxInnerService inner;
    private final UserRepo userRepo;

    /** 1. RuntimeException -> rollback. */
    @Transactional
    public void runtime(String label) {
        rows.save(label);
        throw new IllegalStateException("exp " + label);
    }

    /** 1a. Error -> rollback too. */
    @Transactional
    public void error(String label) {
        rows.save(label);
        throw new AssertionError("exp " + label);
    }

    /** 1b. Exception caught inside the method -> the proxy never sees it -> commit. */
    @Transactional
    public void caught(String label) {
        rows.save(label);
        try {
            throw new IllegalStateException("exp " + label);
        } catch (IllegalStateException e) {
            log.warn("caught: {}", e.getMessage());
        }
    }

    /** 1c. Exception caught, but rollback requested manually -> rollback. */
    @Transactional
    public void rollbackOnly(String label) {
        rows.save(label);
        try {
            throw new IllegalStateException("exp " + label);
        } catch (IllegalStateException e) {
            log.warn("caught, marking rollback-only: {}", e.getMessage());
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
        }
    }

    /** 1d. Inner REQUIRED method fails, outer catches -> UnexpectedRollbackException. */
    @Transactional
    public void nested(String label) {
        rows.save(label);
        try {
            inner.saveAndFail(label + "-inner");
        } catch (IllegalStateException e) {
            log.warn("caught from inner: {}", e.getMessage());
        }
    }

    /** 2. Checked exception -> NO rollback by default -> commit, and the exception still goes out. */
    @Transactional
    public void checked(String label) throws Exception {
        rows.save(label);
        throw new Exception("exp " + label);
    }

    /** 2a. Same, but rollbackFor makes the checked exception roll back. */
    @Transactional(rollbackFor = Exception.class)
    public void checkedRollbackFor(String label) throws Exception {
        rows.save(label);
        throw new Exception("exp " + label);
    }

    /** 3. Self-invocation: this.method() goes around the proxy, so @Transactional is ignored. */
    public void selfInvocation(String label) {
        saveAndFailInTx(label);
    }

    /** Called from the controller it is proxied (3 control); called via this it is not. */
    @Transactional
    public void saveAndFailInTx(String label) {
        log.warn("transaction active: {}", TransactionSynchronizationManager.isActualTransactionActive());
        rows.save(label);
        throw new IllegalStateException("exp " + label);
    }

    /** 3a. Fix: the same call through another bean goes through its proxy -> rollback. */
    public void viaOtherBean(String label) {
        inner.saveAndFail(label);
    }

    /** Usernames from this experiment that are really in the database. */
    public List<String> savedRows(String label) {
        return userRepo.findAllByUsernameIn(List.of(label, label + "-inner"))
                .stream()
                .map(User::getUsername)
                .toList();
    }

}
