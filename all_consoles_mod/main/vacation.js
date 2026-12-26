// ******************************************************************************************
// FILE: vacation.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE: Adds "Send All on Vacation" context menu and minimalist native desk timers.

(function () {
    var ModHelper = {
        hasProperty: function (obj, prop) {
            return Object.prototype.hasOwnProperty.call(obj, prop);
        }
    };

    var VACATION_UI = {
        OFFSET_X: 0,
        OFFSET_Y: 90, // Sits above the desk
        FONT: "bold 13px Arial",
        COLORS: {
            DEFAULT: "#03fc1c",
            NEEDS_VACATION: "#ff0000",
            LT_24: "#dbfc03",
            LT_12: "#fce703",
            LT_6: "#fc8803",
            LT_4: "#fc3903",
            LT_1: "#ff0000"
        }
    };

    var VacationMod = {
        name: "VacationMod",
        containers: {},
        originalContextMenu: null,

        hook: function () {
            GDT.on(GDT.eventKeys.gameplay.weekProceeded, this.onWeekProceeded);
            this.originalContextMenu = UI._showContextMenu;
            UI._showContextMenu = this.showContextMenu;
        },

        showContextMenu: function (b, c, f, l) {
            var isMainMenu = false, isOffice = false;
            // Catch both Vanilla ("Develop New Game...") and TAG Mod ("New Game")
            if (c && c.length > 0) {
                for (var i = 0; i < c.length; i++) {
                    var label = c[i].label || "";
                    if (label === "Develop New Game...".localize() || label === "New Game" || label === "New Game".localize()) {
                        isMainMenu = true;
                    }
                    if (VacationMod.isOfficeItem(c[i])) isOffice = true;
                }
            }
            var co = GameManager.company, staff = co && co.staff;

            // Only shown while at least one staffer besides the boss can still be
            // sent (not already on vacation or queued for one). The game's
            // office menu has its "Develop New Game..." items only while the
            // studio is idle; while a game is being made (or an engine, or
            // contract work) the option is offered when someone needs a
            // vacation, as the game's own "Send on Vacation" is per staffer.
            var offer = !!(staff && (isMainMenu ? staff.some(VacationMod.canSend) :
                isOffice && staff.some(function (s) { return VacationMod.canSend(s) && s.flags && s.flags.needsVacation; })));
            if (offer) {
                // Fix for TAG Mod's hardcoded context menu switch:
                // A short timeout injects the SVG directly into the DOM after it renders.
                setTimeout(function() {
                    if (typeof $ !== "undefined") {
                        // This selector only matches inside the TAG Mod UI.
                        $("#contextMenu .btn-tm-context-unknown").each(function () {
                            if ($(this).text().indexOf("Send ALL staff on vacation".localize()) !== -1) {
                                // Inject SVG from the mod folder
                                var $img = $(this).find("img");
                                $img.attr("src", allconsoles2026_modPath + "/images/icons/island.svg");
                                // Fill TAG's 32x32 iconContainer; preserves its drop shadow and grey frame.
                                $img.css({
                                    "transform": "none",
                                    "position": "relative",
                                    "width": "100%",
                                    "height": "100%",
                                    "left": "0",
                                    "top": "0"
                                });
                                $(this).removeClass("btn-tm-context-unknown");
                            }
                        });
                    }
                }, 10);

                // Ensure proper URL formatting for NW.js img src (Vanilla specifically needs this path)
                var vanillaIconPath = allconsoles2026_modPath + "/images/icons/flip-flops.svg";
                vanillaIconPath = vanillaIconPath.replace(/\\/g, "/");
                if (vanillaIconPath.indexOf("http") !== 0 && vanillaIconPath.indexOf("file") !== 0 && vanillaIconPath.indexOf(":") !== -1) {
                    vanillaIconPath = "file:///" + vanillaIconPath;
                }

                c.push({
                    icon: vanillaIconPath, // Vanilla uses this directly. TAG intercepts it and gets fixed by the timeout above.
                    label: "Send ALL staff on vacation".localize(),
                    action: function () {
                        Sound.click();
                        GameManager.resume(true);
                        VacationMod.sendAllStaffOnVacation();
                    }
                });
            }
            return VacationMod.originalContextMenu.call(UI, b, c, f, l);
        },

        drawTimer: function (overlay, weeks, needsVacation) {
            try {
                if (!overlay || !ModHelper.hasProperty(overlay, "id")) return;

                var id = overlay.id;
                var container;

                if (ModHelper.hasProperty(VacationMod.containers, id)) {
                    container = VacationMod.containers[id];
                    container.removeAllChildren();
                } else {
                    container = new createjs.Container();
                    overlay.addChild(container);
                    VacationMod.containers[id] = container;
                }

                container.x = VACATION_UI.OFFSET_X;
                container.y = VACATION_UI.OFFSET_Y;

                var color = VacationMod.getColor(weeks, needsVacation);

                // Minimalist Vanilla-style floating text (no background box)
                var text = new createjs.Text("{0}w".localize().format(weeks), VACATION_UI.FONT, color);
                text.textBaseline = "top";
                text.textAlign = "center";
                
                // Add the native Game Dev Tycoon text shadow outline
                text.shadow = new createjs.Shadow("#000000", 1, 1, 2);

                container.addChild(text);

                // Rasterize the finished label once per weekly redraw. The
                // shadow is a blurred second text pass that EaselJS 0.5
                // otherwise repeats on every frame for every staffer. The
                // cache bounds include the shadow (offset 1,1, blur 2) with
                // margin, and the bitmap is rendered at the container's
                // concatenated scale so the per-frame blit is 1:1.
                try {
                    var tw = text.getMeasuredWidth();
                    var th = text.getMeasuredLineHeight();
                    var margin = 8;
                    var sc = 1;
                    try {
                        var mx = container.getConcatenatedMatrix();
                        if (mx && isFinite(mx.a) && mx.a > 0) sc = mx.a;
                    } catch (eS) {}
                    container.cache(-tw / 2 - margin, -margin, tw + 2 * margin, th + 2 * margin, sc);
                } catch (eC) {}

            } catch (e) {
                console.error("VacationMod: draw error", e);
            }
        },

        // A staffer Send-All can still send. goOnVacation() resets
        // relaxGained, and the game ends a vacation only once relaxGained
        // reaches 0.3, so sending a staffer who is already away starts the
        // vacation over; a second click every few weeks kept the whole team
        // away for good. The game's own "Send on Vacation" is hidden for
        // staff on vacation for the same reason.
        canSend: function (staff) {
            if (!VacationMod.isValid(staff) || staff.slot === 0) return false;
            var away = (typeof CharacterState !== "undefined" && CharacterState.Vacation) || "Vacation";
            return staff.state !== away && !staff.flags._acPendingVacation;
        },

        // Items the game puts only in the office menu (a click on the floor,
        // not on a staffer), matched by icon since the labels are
        // translated. TAG keeps the game's item list and only restyles it.
        isOfficeItem: function (item) {
            var icon = String((item && item.icon) || "");
            return /context menu icons\/icon_(new_game|staff|game_history|marketing)\.svg$/.test(icon);
        },

        isBusy: function (staff) {
            return !!(staff.currentResearch || staff.currentTraining ||
                (staff.tasks && staff.tasks.length > 0));
        },

        onWeekProceeded: function (e) {
            try {
                var company = e.company;
                if (!company || !company.staff || !Array.isArray(company.staff)) return;

                // Track which overlay ids are still live this tick to
                // prune stale entries from VacationMod.containers below.
                var liveIds = {};

                company.staff.forEach(function (staff) {
                    try {
                        if (!VacationMod.isValid(staff)) return;
                        if (staff.slot === 0) return; // Boss doesn't exhaust

                        // Queued vacation (Send-All, or a burnout complaint that hit
                        // a busy staffer): sent once the staffer is free. A queued
                        // burnout becomes the doubled break when it actually starts.
                        if (staff.flags._acPendingVacation && !VacationMod.isBusy(staff)) {
                            staff.flags._acPendingVacation = false;
                            if (staff.flags._acPendingBurnout) {
                                staff.flags._acPendingBurnout = false;
                                staff.flags._acBurnoutVacation = true;
                            }
                            try { staff.goOnVacation(); } catch (err) {}
                        }
                        // Burnout complaint: the doubled break is served as two
                        // vacations. When the first ends (state is no longer
                        // "Vacation", GDT's CharacterState value) and the staffer
                        // has not been put on a task since, send them off once
                        // more and clear the flag. goOnVacation() on a busy
                        // staffer would orphan their research queue entry.
                        else if (staff.flags._acBurnoutVacation && staff.state !== "Vacation" && !VacationMod.isBusy(staff)) {
                            staff.flags._acBurnoutVacation = false;
                            try { staff.goOnVacation(); } catch (err) {}
                        }

                        var exhausted = ModHelper.hasProperty(staff.flags, "needsVacation") && staff.flags.needsVacation;
                        var weeksLeft = VacationMod.calculateWeeks(staff);
                        var overlay = VisualsManager.getCharacterOverlay(staff);

                        if (overlay) {
                            VacationMod.drawTimer(overlay, weeksLeft, exhausted);
                            if (overlay.id) liveIds[overlay.id] = true;
                        }
                    } catch (err) {
                        console.error("VacationMod: loop error", err);
                    }
                });

                // Prune orphaned container entries. When a staff member is
                // fired / quits / dies their overlay disappears from screen,
                // but the cached container reference stays in the dict
                // forever. Cheap to scan (max ~30 entries even in a long save).
                try {
                    for (var id in VacationMod.containers) {
                        if (!liveIds[id]) delete VacationMod.containers[id];
                    }
                } catch (err2) {}

                // Vacation complaint check (staff 8+ weeks overdue).
                try {
                    VacationMod.checkVacationComplaint(company);
                } catch (err3) {}
            } catch (err) {
                console.error("VacationMod: tick error", err);
            }
        },

        getColor: function (wks, exhausted) {
            if (exhausted) return VACATION_UI.COLORS.NEEDS_VACATION;
            if (wks <= 1) return VACATION_UI.COLORS.LT_1;
            if (wks <= 4) return VACATION_UI.COLORS.LT_4;
            if (wks <= 6) return VACATION_UI.COLORS.LT_6;
            if (wks <= 12) return VACATION_UI.COLORS.LT_12;
            if (wks <= 24) return VACATION_UI.COLORS.LT_24;
            return VACATION_UI.COLORS.DEFAULT;
        },

        isValid: function (staff) {
            return (
                staff &&
                ModHelper.hasProperty(staff, "flags") &&
                ModHelper.hasProperty(staff, "slot") &&
                ModHelper.hasProperty(staff, "name") &&
                ModHelper.hasProperty(staff.flags, "nextVacation")
            );
        },

        calculateWeeks: function (staff) {
            var ms = staff.flags.nextVacation - GameManager.gameTime;
            if (ms < 0) ms = 0;
            return Math.ceil(ms / (GameManager.SECONDS_PER_WEEK * 1000));
        },

        // Weeks the staffer is PAST their nextVacation date, 0 if not overdue.
        // calculateWeeks clamps the overdue side to 0, so the complaint check
        // needs its own measure of how far past due a staffer is.
        overdueWeeks: function (staff) {
            var ms = GameManager.gameTime - staff.flags.nextVacation;
            if (ms < 0) return 0;
            return Math.floor(ms / (GameManager.SECONDS_PER_WEEK * 1000));
        },

        sendAllStaffOnVacation: function () {
            try {
                var c = GameManager.company;
                if (!c || !c.staff || !Array.isArray(c.staff)) return 0;

                var sent = 0;
                var queued = 0;

                c.staff.forEach(function (staff) {
                    if (!VacationMod.canSend(staff)) return;
                    try {
                        if (VacationMod.isBusy(staff)) {
                            // Queue vacation — will fire automatically when task finishes
                            staff.flags._acPendingVacation = true;
                            queued++;
                        } else {
                            staff.goOnVacation();
                            sent++;
                        }
                    } catch (e) {
                        console.error("VacationMod: send error", e);
                    }
                });

                return sent + queued;
            } catch (e) {
                console.error("VacationMod: dispatch error", e);
                return 0;
            }
        },

        // Vacation complaint. A staffer 8+ weeks past their vacation due date
        // can publicly complain about the studio's schedule. Fires at most
        // once per week and twice per game (company.flags.acVacationComplaints).
        checkVacationComplaint: function (company) {
            if (!company || !company.staff || !Array.isArray(company.staff)) return;
            if (!company.flags) company.flags = {};
            if ((company.flags.acVacationComplaints || 0) >= 2) return;

            // The two lifetime complaints must be at least a year apart, so
            // the second cannot land in the same stretch as the first.
            var lastWeek = company.flags.acVacationComplaintLastWeek;
            if (typeof lastWeek === "number" && (company.currentWeek || 0) - lastWeek < 52) return;

            // Office cat (officeCat.js): a resident cat calms things down,
            // lowering the weekly complaint roll from 25% to 20%.
            var complaintChance = ACM.luck.bad(company.flags.acOfficeCat ? 0.20 : 0.25, company);

            for (var i = 0; i < company.staff.length; i++) {
                var staff = company.staff[i];
                if (!VacationMod.isValid(staff) || staff.slot === 0) continue;
                if (VacationMod.overdueWeeks(staff) < 8) continue;
                if (company.getRandom() >= complaintChance) continue;
                VacationMod.fireVacationComplaint(company, staff);
                return; // one complaint per week at most
            }
        },

        // A complaining staffer walks out on vacation immediately, the
        // vacation runs about twice the normal length, and the bad press
        // costs the company 2% of its fans.
        fireVacationComplaint: function (company, staff) {
            var fanLoss = Math.round((company.fans || 0) * 0.02);
            if (fanLoss > 0) company.adjustFans(-fanLoss);

            // A busy staffer is queued like Send-All does, not forced out:
            // goOnVacation() nulls currentResearch but leaves the entry in
            // GameManager.currentResearches (vanilla's own vacation path is
            // gated on isBusy), which orphaned research, training and port
            // tasks. The doubled-break flag is set now so the queued vacation
            // still runs long once it starts.
            var busy = false;
            try {
                busy = VacationMod.isBusy(staff);
                if (busy) {
                    // onWeekProceeded sends the staffer when free and turns
                    // _acPendingBurnout into _acBurnoutVacation at that point.
                    staff.flags._acPendingVacation = true;
                    staff.flags._acPendingBurnout = true;
                } else {
                    staff.flags._acPendingVacation = false;
                    staff.goOnVacation();
                    // Doubled break: _acBurnoutVacation marks the staffer so that
                    // when this first vacation ends, onWeekProceeded sends them off
                    // once more. Two back-to-back vacations are ~2x normal length.
                    // A flag is used rather than a relaxGained tweak because a
                    // stray goOnVacation (Send-All, the vanilla context menu)
                    // resets relaxGained but leaves the flag intact.
                    staff.flags._acBurnoutVacation = true;
                }
            } catch (e) {
                console.error("VacationMod: complaint vacation error", e);
            }

            var text = (busy ? "{0} has hit a wall. After far too long without time off, they are walking out on a long vacation the moment the current work is done.".localize()
                             : "{0} has hit a wall. After far too long without time off, they are walking out on a long vacation, effective immediately.".localize()).format(staff.name);
            if (fanLoss > 0) {
                text += " " + "News of the studio's punishing schedule has spread, and the bad press costs the company {0} fans.".localize().format(UI.getShortNumberString(fanLoss));
            }

            company.notifications.push(new Notification({
                header: "Staff Burnout",
                text: text,
                type: "Events"
            }));

            // Count the complaint only after it has been delivered, so a
            // failure partway through does not burn a lifetime slot with
            // nothing shown.
            company.flags.acVacationComplaints = (company.flags.acVacationComplaints || 0) + 1;
            company.flags.acVacationComplaintLastWeek = company.currentWeek || 0;
        }
    };

    VacationMod.hook();

})();
