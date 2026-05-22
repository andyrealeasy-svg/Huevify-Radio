import './index.css';

const root = document.getElementById('root')!;
root.className = 'min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 font-sans relative overflow-hidden w-full';

const ICONS = {
    Play: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8 ml-1"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>`,
    Pause: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`,
    SkipForward: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>`,
    SkipBack: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>`,
    Volume2: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`,
    Info: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5 mx-auto mb-2 text-zinc-500"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
    List: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>`,
    X: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    PlayMini: `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 text-zinc-600 group-hover:text-green-500 transition-colors ml-0.5"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>`,
};

interface Track {
  id: string;
  name: string;
  file_id: string;
  thumb_file_id?: string;
}

let tracks: Track[] = [];
let currentTrack: Track | null = null;
let trackHistory: Track[] = [];
let isPlaying = false;
let loading = true;
let volume = 1;
let showVolume = false;
let showHistory = false;
let progress = 0;
let duration = 0;

const audio = new Audio();

function formatTime(time: number) {
  if (isNaN(time)) return "0:00";
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

async function fetchTracks() {
  try {
    const res = await fetch('/api/tracks');
    if (res.ok) {
      tracks = await res.json();
      loading = false;
      render();
    }
  } catch (e) {
    console.error("Failed to fetch tracks", e);
    loading = false;
    render();
  }
}

function playTrack(track: Track) {
  if (currentTrack && currentTrack.id !== track.id) {
    trackHistory = [currentTrack, ...trackHistory.filter(t => t.id !== currentTrack!.id)].slice(0, 50);
  }
  currentTrack = track;
  isPlaying = true;
  audio.src = `/api/stream/${currentTrack.file_id}`;
  audio.volume = volume;
  audio.play().catch(e => {
    if (e.name !== 'AbortError') {
      console.error("Playback interrupted", e);
      isPlaying = false;
      render();
    }
  });
  render();
}

function playRandom() {
  if (tracks.length === 0) return;
  const randomIdx = Math.floor(Math.random() * tracks.length);
  playTrack(tracks[randomIdx]);
}

function playPrevious() {
  if (trackHistory.length > 0) {
    const prevTrack = trackHistory[0];
    trackHistory = trackHistory.slice(1);
    currentTrack = prevTrack;
    isPlaying = true;
    audio.src = `/api/stream/${currentTrack.file_id}`;
    audio.volume = volume;
    audio.play().catch(e => {
       if (e.name !== 'AbortError') console.error(e);
    });
    render();
  }
}

function togglePlay() {
  if (!currentTrack && tracks.length > 0) {
    playRandom();
    return;
  }
  if (isPlaying) {
    audio.pause();
    isPlaying = false;
  } else {
    audio.play().catch(e => {
      if (e.name !== 'AbortError') console.error("Playback interrupted", e);
    });
    isPlaying = true;
  }
  render();
}

audio.addEventListener('ended', playRandom);
audio.addEventListener('play', () => { isPlaying = true; render(); });
audio.addEventListener('pause', () => { isPlaying = false; render(); });
audio.addEventListener('timeupdate', () => { progress = audio.currentTime; renderProgress(); });
audio.addEventListener('loadedmetadata', () => { duration = audio.duration; renderProgress(); });
audio.addEventListener('error', () => {
  console.error("Audio playback error");
  isPlaying = false;
  render();
});

// Initial fetch
fetchTracks();
setInterval(fetchTracks, 10000);

// Global event handlers
(window as any).toggleShowHistory = () => { showHistory = !showHistory; render(); };
(window as any).playTrackById = (id: string) => {
  const t = trackHistory.find(x => x.id === id);
  if (t) {
    playTrack(t);
    showHistory = false;
    render();
  }
};
(window as any).toggleShowVolume = () => { showVolume = !showVolume; render(); };
(window as any).setVolumeLevel = (val: string) => { 
  volume = parseFloat(val);
  audio.volume = volume;
  const volLabel = document.getElementById('volume-label');
  if (volLabel) volLabel.textContent = Math.round(volume * 100) + '%';
};
(window as any).onPlayPrevious = playPrevious;
(window as any).onTogglePlay = togglePlay;
(window as any).onPlayRandom = playRandom;
(window as any).onProgressSeek = (val: string) => {
  progress = parseFloat(val);
  audio.currentTime = progress;
  renderProgress();
};

function renderProgress() {
  const pInput = document.getElementById('progress-bar') as HTMLInputElement;
  const tCurr = document.getElementById('time-current');
  const tDur = document.getElementById('time-duration');
  if (pInput) pInput.value = progress.toString();
  if (tCurr) tCurr.textContent = formatTime(progress);
  if (tDur && duration) {
     pInput.max = duration.toString();
     tDur.textContent = formatTime(duration);
  }
}

function render() {
  let botInfoHtml = '';
  if (tracks.length === 0 && !loading) {
    botInfoHtml = `
      <div class="absolute top-8 w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-center text-sm text-zinc-400 z-10">
        ${ICONS.Info}
        <p>No tracks loaded. To play audio from <strong>@Huevify</strong> or other channels:</p>
        <ol class="mt-2 text-xs list-decimal text-left pl-6 space-y-1 text-zinc-500">
           <li>Create a Telegram bot via @BotFather</li>
           <li>Add the bot token to the app's environment vars</li>
           <li>Add the bot to your channel as an admin, or forward audio files directly to the bot</li>
        </ol>
      </div>
    `;
  }

  let defaultCover = `<svg width="200" height="200" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M50 10 C65 10 75 25 75 50 C75 75 65 90 50 90 C35 90 25 75 25 50 C25 35 35 20 40 15" stroke="#22c55e" stroke-width="12" stroke-linecap="round" />
    <path d="M20 50 C30 35 45 40 55 55 C65 70 80 60 85 50" stroke="#22c55e" stroke-width="12" stroke-linecap="round" />
    <circle cx="85" cy="50" r="6" fill="#22c55e" />
  </svg>`;

  root.innerHTML = `
    ${botInfoHtml}
    <div class="w-full max-w-sm flex flex-col items-center relative z-10">
      
      <div class="w-full flex justify-between items-center mb-8 px-4 opacity-70">
          <h1 class="text-xl font-bold tracking-tight text-white flex-1 text-center">HUEVIFY <span class="text-green-500">RADIO</span></h1>
          <button 
              onclick="toggleShowHistory()"
              class="text-zinc-400 hover:text-white transition-colors absolute right-4"
              title="History"
          >
              ${ICONS.List}
          </button>
      </div>

      <div class="relative flex items-center justify-center mb-12 transition-transform duration-700 ${isPlaying ? 'scale-105' : 'scale-100'}">
        <div class="w-64 h-64 flex items-center justify-center relative z-10 bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden shadow-[0_0_40px_rgba(34,197,94,0.15)]">
           ${currentTrack?.thumb_file_id 
              ? `<img src="/api/stream/${currentTrack.thumb_file_id}" alt="Cover" class="w-full h-full object-cover" referrerpolicy="no-referrer" />` 
              : defaultCover}
        </div>
        ${isPlaying ? '<div class="absolute inset-0 bg-green-500 opacity-20 blur-[80px] rounded-full pointer-events-none mix-blend-screen"></div>' : ''}
      </div>

      <div class="text-center mb-10 w-full px-4">
        <h2 class="text-xl font-medium tracking-tight text-white mb-2 truncate">
          ${currentTrack ? currentTrack.name : 'Ready to Play'}
        </h2>
        <p class="text-sm font-mono text-green-500/80 tracking-widest uppercase flex items-center justify-center gap-2">
          ${isPlaying ? '<span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>' : ''}
          ${currentTrack ? (isPlaying ? 'Live' : 'Paused') : 'Not Playing'}
        </p>
      </div>

      <div class="flex items-center justify-center space-x-6 w-full px-4 relative">
        <div class="relative group flex items-center justify-center">
           <button 
              onclick="toggleShowVolume()"
              class="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
              title="Volume"
           >
              ${ICONS.Volume2}
           </button>
           ${showVolume ? `
              <div class="absolute bottom-12 left-1/2 -translate-x-1/2 p-4 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl flex flex-col items-center gap-2">
                  <span id="volume-label" class="text-xs text-zinc-500 font-mono">${Math.round(volume * 100)}%</span>
                  <input 
                      type="range" 
                      min="0" max="1" step="0.01" 
                      value="${volume}"
                      oninput="setVolumeLevel(this.value)"
                      class="h-24 w-1 appearance-none bg-zinc-800 rounded-full outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-green-500"
                      style="writing-mode: vertical-lr; direction: rtl;"
                  />
              </div>
           ` : ''}
        </div>

        <button 
          onclick="onPlayPrevious()"
          ${trackHistory.length === 0 ? 'disabled' : ''}
          class="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Previous Track"
        >
          ${ICONS.SkipBack}
        </button>

        <button 
          onclick="onTogglePlay()"
          ${tracks.length === 0 ? 'disabled' : ''}
          class="w-16 h-16 flex items-center justify-center bg-green-500 text-black rounded-full hover:bg-green-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:shadow-[0_0_30px_rgba(34,197,94,0.5)] shrink-0"
        >
          ${isPlaying ? ICONS.Pause : ICONS.Play}
        </button>

        <button 
          onclick="onPlayRandom()"
          ${tracks.length === 0 ? 'disabled' : ''}
          class="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Next Track"
        >
          ${ICONS.SkipForward}
        </button>
        
        <div class="w-10 h-10"></div>
      </div>

      ${currentTrack ? `
        <div class="w-full mt-8 px-4 flex items-center gap-3">
          <span id="time-current" class="text-xs text-zinc-500 font-mono w-10 text-right">${formatTime(progress)}</span>
          <input
            id="progress-bar"
            type="range"
            min="0"
            max="${duration || 100}"
            value="${progress}"
            oninput="window.onProgressSeek(this.value)"
            class="flex-1 h-1.5 appearance-none bg-zinc-800 rounded-full outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-green-500 hover:[&::-webkit-slider-thumb]:scale-125 transition-all cursor-pointer"
          />
          <span id="time-duration" class="text-xs text-zinc-500 font-mono w-10">${formatTime(duration)}</span>
        </div>
      ` : ''}
    </div>
    
    ${showHistory ? `
       <div class="absolute inset-x-0 bottom-0 top-auto z-50 bg-zinc-950/95 backdrop-blur-md rounded-t-2xl border-t border-zinc-800 max-h-[70vh] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
          <div class="flex justify-between items-center p-4 border-b border-zinc-800">
             <h3 class="font-semibold text-white">Listening History</h3>
             <button onclick="toggleShowHistory()" class="text-zinc-500 hover:text-white p-1">
                ${ICONS.X}
             </button>
          </div>
          <div class="flex-1 overflow-y-auto p-2">
             ${trackHistory.length === 0 ? (
                '<p class="text-center text-zinc-500 py-10 text-sm">No tracks played yet.</p>'
             ) : (
                '<ul class="space-y-1">' +
                   trackHistory.map((t) => `
                      <li>
                         <button 
                            onclick="playTrackById('${t.id}')"
                            class="w-full text-left p-3 rounded-md hover:bg-zinc-800/50 transition-colors flex items-center gap-3 group"
                         >
                            <div class="w-8 h-8 rounded bg-zinc-900 flex items-center justify-center shrink-0">
                               ${ICONS.PlayMini}
                            </div>
                            <span class="text-sm text-zinc-300 truncate font-medium">${t.name}</span>
                         </button>
                      </li>
                   `).join('') +
                '</ul>'
             )}
          </div>
       </div>
    ` : ''}
  `;

  // Restore focus if needed, or just let state settle
  renderProgress(); // ensure DOM is in sync with audio state right after render
}

render();
