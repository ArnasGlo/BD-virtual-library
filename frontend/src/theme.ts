import { createTheme } from '@mantine/core'
import type { MantineColorsTuple } from '@mantine/core'

// Shade 6 of each ramp is the exact color sampled from the VIKO logo; the other shades
// are tints and shades of it. index.css reads these through Mantine's CSS variables.
const brand: MantineColorsTuple = [
  '#f2f7fb',
  '#dbe8f3',
  '#b3cee6',
  '#87b2d7',
  '#5c96c9',
  '#2e79b9',
  '#005baa',
  '#004e92',
  '#00427c',
  '#003766',
]

const accent: MantineColorsTuple = [
  '#f2fbf7',
  '#dbf4e9',
  '#b3e8cf',
  '#87dbb4',
  '#5cce99',
  '#2ec07d',
  '#00b260',
  '#009953',
  '#008246',
  '#006b3a',
]

export const theme = createTheme({
  colors: { brand, accent },
  primaryColor: 'brand',
  black: '#1f2933',
  defaultRadius: 'md',
})
