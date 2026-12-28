// ******************************************************************************************
// FILE: notes.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   In-game "Notes" panel. A two-pane window opened from the star sidebar menu:
//   a list of notes on the left (with a "+ New note" box pinned at the top) and
//   an editor (title field + body textarea) on the right.
//
// SYSTEM OVERVIEW:
//   1. acShowNotes(): builds the modal, renders the note list and editor, wires
//      create / select / edit / delete. Exposed on window for marketShare.js.
//   2. Notes are stored per save game in company.flags.acNotes as an array of
//      { id, title, body }. Title/body edits commit straight into that array on
//      the input event (auto-save); the array is serialized with the save by GDT.
//
// The panel is opened on demand only, from the star sidebar menu.
//
// STATE (company.flags, save-persistent):
//   acNotes: array of { id:string, title:string, body:string }.
// ******************************************************************************************

(function () {

    // CSS is loaded the same way marketShare.js / helpGuide.js load theirs.
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/notes.css";
        document.head.appendChild(link);
    })();

    function acPlayBtnSound() {
        try { createjs.Sound.play("clickSound"); } catch (e) {}
    }

    // The per-save notes array. Initialises company.flags / acNotes on first
    // use. Returns null when there is no active company (e.g. the main menu).
    function getNotes() {
        try {
            var company = GameManager.company;
            if (!company) return null;
            if (!company.flags) company.flags = {};
            if (!Array.isArray(company.flags.acNotes)) company.flags.acNotes = [];
            return company.flags.acNotes;
        } catch (e) { return null; }
    }

    function makeNoteId() {
        return "n" + Date.now().toString(36) + Math.floor(Math.random() * 1000000).toString(36);
    }

    // ── PANEL ────────────────────────────────────────────────────
    function acShowNotes() {
        try {
            // Already open: do nothing (guards a double menu click).
            if (document.getElementById("acNotesWindow")) return;
            if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();

            var notes = getNotes();
            if (notes === null) return;  // no active company

            acPlayBtnSound();
            try { GameManager.pause(true); } catch (e) {}

            // id of the note shown in the editor; null = empty state.
            var selectedId = notes.length ? notes[0].id : null;

            var backdrop = document.createElement("div");
            backdrop.id = "acNotesBackdrop";

            var win = document.createElement("div");
            win.id = "acNotesWindow"; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

            var title = document.createElement("div");
            title.className = "acNotesTitle";
            title.textContent = "Notes".localize();
            win.appendChild(title);

            var bodyWrap = document.createElement("div");
            bodyWrap.className = "acNotesBody";

            var listPane = document.createElement("div");
            listPane.className = "acNotesList";

            var editorPane = document.createElement("div");
            editorPane.className = "acNotesEditor";

            bodyWrap.appendChild(listPane);
            bodyWrap.appendChild(editorPane);
            win.appendChild(bodyWrap);

            var closeBtn = document.createElement("button");
            closeBtn.className = "acCloseBtn";
            closeBtn.textContent = "Close".localize();
            win.appendChild(closeBtn);
            if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });

            function findNote(id) {
                for (var i = 0; i < notes.length; i++) {
                    if (notes[i].id === id) return notes[i];
                }
                return null;
            }

            // A blank title shows as a muted "Untitled" placeholder in the list.
            function applyRowLabel(labelEl, note) {
                var t = (note.title || "").replace(/^\s+|\s+$/g, "");
                if (t) {
                    labelEl.textContent = t;
                    labelEl.className = "acNotesRowLabel";
                } else {
                    labelEl.textContent = "Untitled".localize();
                    labelEl.className = "acNotesRowLabel acNotesRowLabelEmpty";
                }
            }

            function renderEditor() {
                editorPane.innerHTML = "";
                var note = selectedId ? findNote(selectedId) : null;
                if (!note) {
                    var empty = document.createElement("div");
                    empty.className = "acNotesEmpty";
                    empty.textContent = notes.length
                        ? "Select a note on the left.".localize()
                        :"No note yet. Click + New note to create one.".localize();
                    editorPane.appendChild(empty);
                    return;
                }

                var titleInput = document.createElement("input");
                titleInput.type = "text";
                titleInput.className = "acNotesTitleInput";
                titleInput.setAttribute("placeholder", "Note title".localize());
                titleInput.setAttribute("maxlength", "80");
                titleInput.value = note.title || "";
                titleInput.oninput = function () {
                    note.title = titleInput.value;
                    var row = document.getElementById("acNoteRow_" + note.id);
                    if (row) {
                        var lbls = row.getElementsByClassName("acNotesRowLabel");
                        if (lbls.length) applyRowLabel(lbls[0], note);
                    }
                };
                editorPane.appendChild(titleInput);

                var bodyArea = document.createElement("textarea");
                bodyArea.className = "acNotesBodyArea";
                bodyArea.setAttribute("placeholder", "Write your note...".localize());
                bodyArea.value = note.body || "";
                bodyArea.oninput = function () { note.body = bodyArea.value; };
                // Vanilla's window.onkeyup scrolls the office on the arrow
                // keys unless the target is an INPUT; a TEXTAREA is not one,
                // so cursor movement in the note scrolled the office behind
                // the panel (audit 2026-09-07). Keys stay inside the panel;
                // ESC still bubbles to the panel's own close handler.
                var stopKeys = function (e) { if (e.keyCode !== 27) e.stopPropagation(); };
                bodyArea.addEventListener("keydown", stopKeys, false);
                bodyArea.addEventListener("keyup", stopKeys, false);
                bodyArea.addEventListener("keypress", stopKeys, false);
                editorPane.appendChild(bodyArea);
            }

            function selectNote(id) {
                if (selectedId === id) return;
                selectedId = id;
                renderList();
                renderEditor();
            }

            function deleteNote(id) {
                for (var i = 0; i < notes.length; i++) {
                    if (notes[i].id === id) { notes.splice(i, 1); break; }
                }
                if (selectedId === id) selectedId = notes.length ? notes[0].id : null;
                renderList();
                renderEditor();
            }

            function renderList() {
                listPane.innerHTML = "";

                // "make new note" box — always pinned as the first thing.
                var newBox = document.createElement("div");
                newBox.className = "acNotesNewBox";
                newBox.textContent = "+ New note".localize();
                newBox.onclick = function () {
                    acPlayBtnSound();
                    var n = { id: makeNoteId(), title: "", body: "" };
                    notes.unshift(n);
                    selectedId = n.id;
                    renderList();
                    renderEditor();
                    var ti = editorPane.getElementsByClassName("acNotesTitleInput")[0];
                    if (ti) ti.focus();
                };
                listPane.appendChild(newBox);

                var rowsWrap = document.createElement("div");
                rowsWrap.className = "acNotesRows";

                for (var i = 0; i < notes.length; i++) {
                    (function (note) {
                        var row = document.createElement("div");
                        row.id = "acNoteRow_" + note.id;
                        row.className = "acNotesRow" +
                            (note.id === selectedId ? " acNotesRowActive" : "");

                        var lbl = document.createElement("span");
                        applyRowLabel(lbl, note);
                        row.appendChild(lbl);

                        // Delete: the first click arms the button ("Delete?"),
                        // a second click within 2.5s confirms. Stops an
                        // accidental single click from destroying a note.
                        var del = document.createElement("span");
                        del.className = "acNotesDelBtn";
                        del.textContent = "×";
                        var armed = false;
                        var armTimer = null;
                        function disarm() {
                            armed = false;
                            if (armTimer) { clearTimeout(armTimer); armTimer = null; }
                            del.textContent = "×";
                            del.className = "acNotesDelBtn";
                        }
                        del.onclick = function (e) {
                            if (e && e.stopPropagation) e.stopPropagation();
                            if (armed) {
                                disarm();
                                deleteNote(note.id);
                            } else {
                                armed = true;
                                del.textContent = "Delete?".localize();
                                del.className = "acNotesDelBtn acNotesDelArmed";
                                armTimer = setTimeout(disarm, 2500);
                            }
                        };
                        row.appendChild(del);

                        row.onclick = function () { selectNote(note.id); };
                        rowsWrap.appendChild(row);
                    })(notes[i]);
                }

                listPane.appendChild(rowsWrap);
            }

            renderList();
            renderEditor();

            document.body.appendChild(backdrop);
            document.body.appendChild(win);
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { win.classList.add("acShow"); });
            });

            function doClose() {
                document.removeEventListener("keydown", onEsc);
                win.classList.remove("acShow");
                win.classList.add("acHide");
                setTimeout(function () {
                    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                    if (win.parentNode) win.parentNode.removeChild(win);
                    try { GameManager.resume(true); } catch (e) {}
                }, 150);
            }

            function onEsc(e) {
                if (e.keyCode === 27) { e.stopPropagation(); doClose(); }
            }
            document.addEventListener("keydown", onEsc);
            backdrop.onclick = doClose;
            closeBtn.onclick = function () { acPlayBtnSound(); doClose(); };
        } catch (e) {
            // Panel construction threw partway. pause(true) ran near the top,
            // but resume(true) is only reachable through doClose(); resume here
            // and drop any partial DOM so the game cannot be left frozen.
            try { GameManager.resume(true); } catch (e2) {}
            var failedBackdrop = document.getElementById("acNotesBackdrop");
            if (failedBackdrop && failedBackdrop.parentNode) {
                failedBackdrop.parentNode.removeChild(failedBackdrop);
            }
            var failedWin = document.getElementById("acNotesWindow");
            if (failedWin && failedWin.parentNode) {
                failedWin.parentNode.removeChild(failedWin);
            }
        }
    }

    // ── PUBLIC API ───────────────────────────────────────────────
    window.acShowNotes = acShowNotes;
})();
