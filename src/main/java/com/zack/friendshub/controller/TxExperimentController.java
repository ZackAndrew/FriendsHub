package com.zack.friendshub.controller;

import com.zack.friendshub.service.TxExperimentService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * POST /api/experimental/{name}, where name is one of:
 * runtime, error, caught, rollback-only, nested, checked, checked-rollback-for,
 * self-invocation, proxy-call, via-other-bean
 * Runs one experiment and reports what really ended up in the database.
 */
@RestController
@RequestMapping("/api/experimental")
@RequiredArgsConstructor
public class TxExperimentController {
    private final TxExperimentService service;

    @PostMapping("/{name}")
    public Map<String, Object> run(@PathVariable String name) {
        String label = name + "-" + UUID.randomUUID().toString().substring(0, 6);

        String outcome;
        try {
            switch (name) {
                case "runtime" -> service.runtime(label);
                case "error" -> service.error(label);
                case "caught" -> service.caught(label);
                case "rollback-only" -> service.rollbackOnly(label);
                case "nested" -> service.nested(label);
                case "checked" -> service.checked(label);
                case "checked-rollback-for" -> service.checkedRollbackFor(label);
                case "self-invocation" -> service.selfInvocation(label);
                case "proxy-call" -> service.saveAndFailInTx(label);
                case "via-other-bean" -> service.viaOtherBean(label);
                default -> throw new IllegalArgumentException("Unknown experiment: " + name);
            }
            outcome = "returned normally";
        } catch (Throwable t) {
            outcome = t.getClass().getSimpleName() + ": " + t.getMessage();
        }

        return Map.of(
                "label", label,
                "outcome", outcome,
                "rowsInDb", service.savedRows(label));
    }
}
