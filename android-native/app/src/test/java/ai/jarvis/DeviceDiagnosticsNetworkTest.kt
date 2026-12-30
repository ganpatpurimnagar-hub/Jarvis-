package ai.jarvis

import ai.jarvis.core.device.DeviceDiagnostics
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceDiagnosticsNetworkTest {

    @Test
    fun onlineRequiresInternetAndValidatedCapabilities() {
        assertTrue(DeviceDiagnostics.hasValidatedInternet(true, true))
        assertFalse(DeviceDiagnostics.hasValidatedInternet(true, false))
        assertFalse(DeviceDiagnostics.hasValidatedInternet(false, true))
        assertFalse(DeviceDiagnostics.hasValidatedInternet(false, false))
    }
}
