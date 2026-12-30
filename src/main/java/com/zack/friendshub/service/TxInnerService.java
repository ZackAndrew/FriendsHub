package com.zack.friendshub.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Separate bean, so calls from TxExperimentService go through the transactional proxy.
 */
@Service
@RequiredArgsConstructor
public class TxInnerService {
    private final TxRows rows;

    /** REQUIRED: joins the caller's transaction. */
    @Transactional
    public void saveAndFail(String label) {
        rows.save(label);
        throw new IllegalStateException("inner " + label);
    }
}
