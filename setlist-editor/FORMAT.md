# StajPilot Setlist Backup v1

`StajPilot_Setlists_YYYY-MM-DD.stajset` is a whole-book binary backup, not
a Song file or the mobile app's private Setlist storage format.

- Header: ASCII `SPSE` followed by the version byte `01`.
- Next, exactly 20 records, in Setlist 01 to 20 order.
- Each record contains one byte with the UTF-8 name length, that many
  UTF-8 bytes, then 20 bank bytes in slot order. A name must contain non-space
  text and fit 32 UTF-16 code units and 96 bytes. Banks 1-125 are valid; 0 is
  an empty slot. Repeated banks are allowed.
- Reject unknown versions, malformed UTF-8, out-of-range banks, truncation,
  and trailing bytes before showing the replacement confirmation.
- File size is at most 2,345 bytes. No Song names, rig data, scenes, images,
  playback selection, or mode settings are in the file.

The editor opens directly from `index.html`. It reads files locally and writes
only its own browser storage key. The two mobile apps need a matching import
and export implementation before these files can be transferred to a device.

An optional `.stajpilot` Song file provides a read-only bank-to-name lookup
for the current browser session. It does not add Song names to the backup
or change any assignments. Choosing a named Song edits only the chosen slot's
bank number; selecting the same bank for multiple slots is allowed.
Every slot offers banks 1-125, with or without a Song file. Unnamed banks remain
selectable when a Song file is loaded.
