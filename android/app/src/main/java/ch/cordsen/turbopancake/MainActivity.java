// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

package ch.cordsen.turbopancake;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareTargetPlugin.class);
        super.onCreate(savedInstanceState);
        takeSharedText(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        takeSharedText(intent);
    }

    /** Text shared from another app (the Android share menu) is handed to the web part of the app. */
    private void takeSharedText(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        // Android gives the same intent again when it restores the app from its history: not a new share.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null || text.toString().trim().isEmpty()) return;
        ShareTargetPlugin.put(text.toString());
        intent.setAction(null); // handled
        PluginHandle handle = getBridge() == null ? null : getBridge().getPlugin("ShareTarget");
        if (handle != null) ((ShareTargetPlugin) handle.getInstance()).announce();
    }
}
