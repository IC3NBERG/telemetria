import { HEADER_SIZE, parseHeader } from '../header'
import { readUInt8Array, readInt8Array } from '../utils'
import type { ParsedPacket, MarshalZone, WeatherForecastSample } from '../types'

const MARSHAL_ZONE_SIZE = 5
const WEATHER_SAMPLE_SIZE = 8
const MAX_MARSHAL_ZONES = 21
const MAX_WEATHER_SAMPLES = 64

export function parseSession(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  if (buf.length < 699) {
    return { header, data: { _truncated: true } }
  }
  let o = HEADER_SIZE

  const weather = buf.readUInt8(o)
  const trackTemperature = buf.readInt8(o + 1)
  const airTemperature = buf.readInt8(o + 2)
  const totalLaps = buf.readUInt8(o + 3)
  const trackLength = buf.readUInt16LE(o + 4)
  const sessionType = buf.readUInt8(o + 6)
  const trackId = buf.readInt8(o + 7)
  const formula = buf.readUInt8(o + 8)
  o += 9

  const sessionTimeLeft = buf.readUInt16LE(o)
  const sessionDuration = buf.readUInt16LE(o + 2)
  const pitSpeedLimit = buf.readUInt8(o + 4)
  o += 5

  const gamePaused = buf.readUInt8(o)
  const isSpectating = buf.readUInt8(o + 1)
  const spectatorCarIndex = buf.readUInt8(o + 2)
  const sliProNativeSupport = buf.readUInt8(o + 3)
  const numMarshalZones = buf.readUInt8(o + 4)
  o += 5

  const marshalZones: MarshalZone[] = []
  for (let i = 0; i < Math.min(numMarshalZones, MAX_MARSHAL_ZONES); i++) {
    marshalZones.push({
      zoneStart: buf.readFloatLE(o + i * MARSHAL_ZONE_SIZE),
      zoneFlag: buf.readInt8(o + i * MARSHAL_ZONE_SIZE + 4),
    })
  }
  o += MAX_MARSHAL_ZONES * MARSHAL_ZONE_SIZE

  const safetyCarStatus = buf.readUInt8(o)
  const networkGame = buf.readUInt8(o + 1)
  const numWeatherForecastSamples = buf.readUInt8(o + 2)
  o += 3

  const weatherForecastSamples: WeatherForecastSample[] = []
  for (let i = 0; i < Math.min(numWeatherForecastSamples, MAX_WEATHER_SAMPLES); i++) {
    const ws = o + i * WEATHER_SAMPLE_SIZE
    weatherForecastSamples.push({
      sessionType: buf.readUInt8(ws),
      timeOffset: buf.readUInt8(ws + 1),
      weather: buf.readUInt8(ws + 2),
      trackTemperature: buf.readInt8(ws + 3),
      airTemperature: buf.readInt8(ws + 5),
      rainPercentage: buf.readUInt8(ws + 7),
    })
  }
  o += MAX_WEATHER_SAMPLES * WEATHER_SAMPLE_SIZE

  const forecastAccuracy = buf.readUInt8(o)
  const aiDifficulty = buf.readUInt8(o + 1)
  const seasonLinkIdentifier = buf.readUInt32LE(o + 2)
  const weekendLinkIdentifier = buf.readUInt32LE(o + 6)
  const sessionLinkIdentifier = buf.readUInt32LE(o + 10)
  const pitStopWindowIdealLap = buf.readUInt8(o + 14)
  const pitStopWindowLatestLap = buf.readUInt8(o + 15)
  const pitStopRejoinPosition = buf.readUInt8(o + 16)
  o += 17

  const gameMode = buf.readUInt8(o + 9)
  const ruleSet = buf.readUInt8(o + 10)
  const timeOfDay = buf.readUInt32LE(o + 11)
  const sessionLength = buf.readUInt8(o + 15)

  return {
    header,
    data: {
      weather, trackTemperature, airTemperature, totalLaps, trackLength,
      sessionType, trackId, formula, sessionTimeLeft, sessionDuration,
      pitSpeedLimit, safetyCarStatus, networkGame, forecastAccuracy,
      aiDifficulty, seasonLinkIdentifier, weekendLinkIdentifier,
      sessionLinkIdentifier, pitStopWindowIdealLap, pitStopWindowLatestLap,
      pitStopRejoinPosition, gameMode, ruleSet, timeOfDay, sessionLength,
      marshalZones, weatherForecastSamples,
    },
  }
}
