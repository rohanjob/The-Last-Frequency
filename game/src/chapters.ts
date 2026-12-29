export type Mission = { x: number; z: number; label: string; story: string; task: string }
export const zones = ['Halden Institute', 'Blackpine Forest', 'Hollow Acre']
export const missions: Mission[] = []
function objective(stage: number, x: number, z: number, label: string, story: string, task = 'take') {
  missions[stage] = { x, z, label, story, task }
}
objective(
  5,
  74,
  -8,
  'Develop the brain scan',
  'In the negative, nineteen white threads lead out of Iris’s skull. A technician has scratched the bypass sequence into the film.  4 • 1 • 7.',
  'dark',
)
objective(
  6,
  86,
  -15,
  'Override the isolation shutter',
  'A service car opens. The old files are one floor up.',
  '417',
)
objective(
  7,
  120,
  -16,
  'Play the last archive reel',
  '“They buried empty coffins in Hollow Acre. The names are still in the machine.”',
  'tape',
)
objective(
  10,
  160,
  -6,
  'Recover the ranger’s lantern',
  'There are footprints around the lamp. Two pairs lead north. The third circles me.',
)
objective(
  11,
  149,
  -9,
  'Inspect the trail marker',
  'A ranger left a warning. “They see the beam through the trees. Kill your light before you kneel.”',
  'crouch',
)
objective(
  12,
  148,
  -19,
  'Recover the broken aerial',
  'A section of copper bears the same serial number as the lift. The wire leads east.',
)
objective(
  13,
  159,
  -15,
  'Connect the aerial',
  'A cracked meter jumps to life. Someone has circled 73.4 MHz in red.',
  'switch',
)
objective(
  14,
  171,
  -8,
  'Tune the lookout post',
  'A ranger whispers, “I lit the fire towers from east to west. Three. Eight. Two.”',
  '734',
)
objective(
  15,
  172,
  -22,
  'Open the ranger’s lockbox',
  'An iron clapper lies inside, wrapped in a child’s hospital gown.',
  '382',
)
objective(
  16,
  164,
  -27,
  'Silence the warning bell',
  'The last note turns into footsteps. They are following the sound.',
  'dark',
)
objective(
  17,
  150,
  -30,
  'Recover the sexton’s key',
  'The tag reads HOLLOW ACRE. Iris has tied her ribbon to it.',
)
objective(
  18,
  159,
  -34,
  'Raise the cemetery gate',
  'The gate chains pull taut. A voice asks for its name back.',
  'switch',
)
objective(
  19,
  160,
  -39,
  'Cross into Hollow Acre',
  'The signal is strongest beneath the old chapel.',
  'gate',
)
objective(
  20,
  200,
  -6,
  'Read the burial register',
  'The same name is written on nineteen lines. Each child was buried as Iris Bell.',
)
objective(
  21,
  189,
  -10,
  'Find the unmarked grave',
  'Under the moss is a small brass number.  0 • 6 • 1.',
  'crouch',
)
objective(
  22,
  188,
  -21,
  'Unlock the caretaker’s chest',
  'A steel winding handle. The chapel bell has been silent for nineteen years.',
  '061',
)
objective(
  23,
  200,
  -16,
  'Wind the chapel bell',
  'As the bell turns, a false bottom falls open. A map marks the east cross.',
  'switch',
)
objective(
  24,
  211,
  -9,
  'Read the phosphor inscription',
  'The letters glow when the light goes out. “Call the dead at 88.3 MHz.”',
  'dark',
)
objective(
  25,
  212,
  -22,
  'Tune the grave receiver',
  'Nineteen overlapping voices. One by one, the names become clear.',
  '883',
)
objective(
  26,
  207,
  -31,
  'Place the names on the memorial',
  'The night goes still. Vale’s footsteps keep coming.',
  'switch',
)
objective(
  27,
  191,
  -30,
  'Collect Iris’s locket',
  'Inside is a photograph of us. Two children on a hill, sharing a radio.',
)
objective(
  28,
  199,
  -34,
  'Ground the transmitter',
  'The carrier is steady. I can send the evidence or let her rest.',
  'switch',
)
objective(29, 200, -39, 'Make the final transmission', 'This is where the signal ends.', 'final')
export const lifts = [
  [0, -27.7],
  [80, -19.7],
  [120, -19.7],
]
export function zone(stage: number) {
  return Math.min(2, Math.floor(stage / 10))
}
export function center(x: number) {
  return Math.min(200, Math.max(0, Math.round(x / 40) * 40))
}
export function tier(x: number) {
  return [1, 4, 2, 3, 0, 0][center(x) / 40]
}
export const floorTargets = [1, 1, 1, 1, 1, 2, 2, 3, 4, 4]
export const outdoors = (p: { x: number; z: number }) =>
  p.x > 140 || p.z > 0 || (p.x > 22 && p.x < 58 && p.z < -22)
export const stations: Record<number, number> = { 3: 916, 9: 619, 14: 734, 25: 883 }
export function hint(s: number) {
  if (s === 5 || s === 16 || s === 24) return 'Turn off the flashlight with F'
  if (s === 11 || s === 21) return 'Crouch with C before examining'
  if (s === 6) return 'Film code • 4 1 7'
  if (s === 15) return 'Fire towers • 3 8 2'
  if (s === 22) return 'Brass tag • 0 6 1'
  if (stations[s])
    return s === 9
      ? 'Reverse the digits of 91.6 MHz'
      : 'Channel • ' + (stations[s] / 10).toFixed(1) + ' MHz'
  return ''
}
