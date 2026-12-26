import { useEffect, useRef } from "react";
import { SankeyChartD3, SankeyChartD3Props } from "./SankeyChartD3";

export type SankeyChartSingleProps = {
  id: string;
} & SankeyChartD3Props;

export function SankeyChartSingle(props: SankeyChartSingleProps) {
  const {
    id,
    data,
    direction = "left-to-right",
    colors,
    difference,
    differenceLabel,
    totalAmount,
    height = 760,
    amountScalingFactor = 1e9,
    locale = "en",
    onMouseOver = () => {},
    onMouseOut = () => {},
  } = props;

  const chartRef = useRef(null);

  useEffect(
    () => {
      if (!data || !chartRef.current) return;

      new SankeyChartD3({
        height,
        container: chartRef.current,
        data,
        direction,
        totalAmount,
        difference,
        differenceLabel,
        amountScalingFactor,
        locale,
        colors,
        onMouseOver,
        onMouseOut,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, locale, differenceLabel],
  );

  return <div id={id} className="chart" ref={chartRef}></div>;
}
