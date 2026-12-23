export interface ContentTool {
  slug: string
  name: string
  summary: string
  description: string
  prompt: string
  website?: string
}

export const tools: ContentTool[] = [
  {
    slug: 'hayzen',
    name: 'Hayzen',
    summary: 'Your courses, grades, timetable and notes in one app that your AI can read.',
    description: 'Sign in once with your school login and Hayzen brings your courses, grades, timetable, exams and degree audit onto your laptop, then lets the AI you already use answer questions about them. Pair an iPad with a QR code and your notes show up on your laptop as you write. It is free and open source. It works at Carleton and uOttawa today, and you can add your own school.',
    website: 'https://hayzen.ca',
    prompt: 'Help me set up Hayzen from https://github.com/omaribrahim6/hayzen on this computer, or add my university to it. Ask me which one I want and which school I go to. To set it up, read the README and help me install the latest release for my OS. To add my school, read CONTRIBUTING-UNIVERSITIES.md and check the open issues first. Then fork the repo, add my school to packages/core/src/universities.ts, run pnpm check and help me open a pull request. I will sign in to my school account myself. Never commit my student data, cookies or passwords.',
  },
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
