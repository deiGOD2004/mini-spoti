const PATHS = {
  play: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  next: 'M6 5.5v13a1 1 0 0 0 1.53.85L16 13.9V18h2V6h-2v4.1L7.53 4.65A1 1 0 0 0 6 5.5Z',
  prev: 'M18 5.5v13a1 1 0 0 1-1.53.85L8 13.9V18H6V6h2v4.1l8.47-5.45A1 1 0 0 1 18 5.5Z',
  pin: 'M15 3l6 6-2 1-3 3 .5 4.5L15 19l-4-4-5 5-1-1 5-5-4-4 1.5-1.5L12 9l3-3 1-2Z',
  opacity: 'M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11Zm0 15a4 4 0 0 1-4-4h8a4 4 0 0 1-4 4Z',
  expand: 'M7 14l5-5 5 5H7Z',
  collapse: 'M7 10l5 5 5-5H7Z',
  tray: 'M5 18h14v2H5zM12 4v9.2l3.6-3.6L17 11l-5 5-5-5 1.4-1.4 3.6 3.6V4h0Z',
  close: 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6 6.4 5Z',
  back: 'M15.4 6.4 14 5l-7 7 7 7 1.4-1.4L9.8 12l5.6-5.6Z',
  refresh:
    'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z',
  music: 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z',
  search:
    'M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5Zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Z'
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} fill="currentColor" />
    </svg>
  )
}
