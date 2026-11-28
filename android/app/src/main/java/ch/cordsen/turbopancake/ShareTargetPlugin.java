// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Andreas Cordsen

package ch.cordsen.turbopancake;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Receives text that another app shares with Turbo Pancake (the Android share menu): the text of a receipt
 * read by a scanner app, or the text of a Swiss QR-bill. The app reads it like pasted text.
 *
 * The text waits here until the web part of the app asks for it with takePending(). That covers a cold start
 * (the web part is not running yet). When the app is already open, a "shared" event tells it to ask.
 */
@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {
    private static String pending;

    static synchronized void put(String text) {
        pending = text;
    }

    private static synchronized String take() {
        String text = pending;
        pending = null;
        return text;
    }

    /** Tell the web part that there is something to take. */
    void announce() {
        notifyListeners("shared", new JSObject());
    }

    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject result = new JSObject();
        String text = take();
        if (text != null) {
            result.put("text", text);
        }
        call.resolve(result);
    }
}
