package com.andararejomakmur.devsalesos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveTrackingNotificationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
