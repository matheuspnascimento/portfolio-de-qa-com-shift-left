package br.com.lojaqa.support;

import org.junit.jupiter.api.extension.AfterTestExecutionCallback;
import org.junit.jupiter.api.extension.BeforeEachCallback;
import org.junit.jupiter.api.extension.ExtensionContext;

public class LogOnFailure implements BeforeEachCallback, AfterTestExecutionCallback {
    @Override
    public void beforeEach(ExtensionContext context) {
        ExchangeLog.start();
    }

    @Override
    public void afterTestExecution(ExtensionContext context) {
        String log = ExchangeLog.drain();
        if (context.getExecutionException().isPresent()) {
            System.out.println("=== Falha em " + context.getDisplayName() + " ===\n" + log);
        }
    }
}
