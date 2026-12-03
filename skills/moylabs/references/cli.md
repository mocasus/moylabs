# CLI

```bash
moylabs render <project> [out.mp4]        # render every scene + audio to one MP4
moylabs video  <page.html> <out.mp4>      # one page as an MP4
moylabs stills <page.html> <outDir> <t...># PNG/JPEG frames at times
moylabs events <page.html> <out.json>     # dump window.EVENTS
moylabs beats  <audio> <out.json>         # beat times + bpm
moylabs captions <srt> <out.model.json>   # caption scene from an SRT
moylabs cut    <srt> <out.json>           # remove pauses (--retimed out.srt)
moylabs start  [project] [--port 4173]    # run the review viewer
moylabs edit   [project] [--scene N]      # open a project at scene N in the viewer
moylabs studio [project]                  # visual studio for model scenes
moylabs dialogue import <project> --audio <file> --timing <srt|json>
moylabs dialogue sync <project> [--apply] # build the scene timeline
moylabs dialogue check <project>          # verify audio and durations
moylabs import <project> [dest]           # validate/copy a freeform project
moylabs new    <folder>                   # create a sample project
moylabs setup  [--dir .claude/skills]     # install this skill
moylabs update                            # print the upgrade command
moylabs uninstall [--dir .claude/skills]  # remove this skill
moylabs bench                             # small render benchmark
moylabs doctor                            # check Node, Chrome, ffmpeg, ffprobe
```

Common flags: `--fps`, `--scale`, `--format`, `--audio`, `--chrome`, `--parallel`, `--codec` (`h264`|`hevc`), `--bitrate`, `--only`.

- `render` reuses unchanged scenes from the content-addressed cache; `--only 2,3` re-renders just those scene numbers.
- Output order always follows `project.json`, even with `--parallel`.
- `stills` and `video` use `--scale 1` to render at the canvas size.
