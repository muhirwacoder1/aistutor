import type { Language, TurnOutput } from "../model";
import { findGraph } from "./graphs";

const short = (value: number) => Number(value.toPrecision(5)).toString();
export function graphLesson(
  question: string,
  language: Language,
): TurnOutput | null {
  const graph = findGraph(question);
  const trend = question.match(
    /Unscaled line graph: (rising|falling|level) from left to right/i,
  )?.[1];
  if (!graph && !trend) return null;
  let en: string, rw: string;
  if (!graph) {
    const direction =
      trend === "rising"
        ? ["increases", "kariyongera"]
        : trend === "falling"
          ? ["decreases", "karagabanuka"]
          : ["stays the same", "kaguma uko kari"];
    en =
      "Moving right along the horizontal axis, the vertical value " +
      direction[0] +
      ". Add numbers and units to the axes to measure the rate of change.";
    rw =
      "Iyo ugana iburyo ku murongo utambitse, agaciro ko ku murongo uhagaze " +
      direction[1] +
      ". Andika imibare n’ibipimo ku mirongo yombi kugira ngo upime ihinduka.";
  } else if (graph.kind === "function") {
    const requested = question.match(/\bx\s*(?:=|is)\s*(-?\d+(?:\.\d+)?)/i);
    const a = requested
        ? Number(requested[1])
        : (graph.range[0] + graph.range[1]) / 2,
      b = graph.at(a);
    if (Number.isFinite(b) && Math.abs(b) < 1e12) {
      en =
        "For " +
        graph.label +
        ", substitute " +
        short(a) +
        " for x. The result is y = " +
        short(b) +
        ", so the graph passes through (" +
        short(a) +
        ", " +
        short(b) +
        ").";
      rw =
        "Muri " +
        graph.label +
        ", shyira " +
        short(a) +
        " mu mwanya wa x. Ubona y = " +
        short(b) +
        ", bityo igishushanyo kinyura ku kadomo (" +
        short(a) +
        ", " +
        short(b) +
        ").";
    } else {
      en =
        "This expression has no finite value at x = " +
        short(a) +
        ". Read the other plotted values in the table.";
      rw =
        "Iyi mibare nta gaciro gafite iherezo itanga iyo x = " +
        short(a) +
        ". Reba izindi ndangagaciro mu mbonerahamwe.";
    }
  } else if (graph.kind === "points") {
    const { x, y } = graph.points[0];
    en =
      "The first point is (" +
      x +
      ", " +
      y +
      "). Locate " +
      x +
      " on the horizontal axis and " +
      y +
      " on the vertical axis. Each dot marks one coordinate pair.";
    rw =
      "Akadomo ka mbere ni (" +
      x +
      ", " +
      y +
      "). Shaka " +
      x +
      " ku murongo utambitse na " +
      y +
      " ku murongo uhagaze. Buri kadomo kerekana indangagaciro ebyiri.";
  } else {
    const max = Math.max(...graph.values.map((item) => item.value));
    const labels = graph.values
      .filter((item) => item.value === max)
      .map((item) => item.name)
      .join(", ");
    en =
      "The highest value is " +
      max +
      " (" +
      labels +
      "). Each bar shows the value recorded for its category.";
    rw =
      "Agaciro kanini ni " +
      max +
      " (" +
      labels +
      "). Buri nkingi yerekana agaciro kanditswe mu cyiciro cyayo.";
  }
  return {
    text: language === "en" ? en : language === "rw" ? rw : en + "\n\n" + rw,
    visual: null,
    source: null,
  };
}
