export const tools = [
  {
    slug: 'workflow-lab',
    name: 'AI Workflow Lab',
    summary: 'Turn a saved tech video into a skill your coding agent can use.',
    description: 'Send your agent a Reel, TikTok or YouTube link. It reads the transcript, checks the key frames and tests the workflow in a sandbox before you decide what to keep.',
    prompt: 'Set up AI Workflow Lab from https://github.com/omaribrahim6/workflow-lab for this coding agent. Read the README and inspect the installer first. Check my OS and Python version, then clone the repo into a new folder and run install.py --skills-only with the appropriate Python command. Ask before replacing existing skills. Verify which skills the agent can find and show me how to try one with a video link.',
  },
  {
    slug: 'reel-kit',
    name: 'Reel Kit',
    summary: 'Edit vertical videos from raw phone footage with a coding agent.',
    description: 'WhisperX timestamps each word so you can cut pauses and retakes. HyperFrames adds animated captions and B-roll, then FFmpeg mixes the audio for the final export.',
    prompt: 'Set up Reel Kit from https://github.com/omaribrahim6/reel-kit on this computer. Read the README and inspect tools/setup.py first. Clone into a new folder, create a Python virtual environment and follow the quick start for my OS. Ask before installing system packages or downloading large models. Run the setup checks for WhisperX, FFmpeg and HyperFrames. Report any missing dependencies and show me where to put my first clip. Leave my original footage untouched.',
  },
]
