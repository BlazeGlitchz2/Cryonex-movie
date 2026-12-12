import type { ComponentProps } from "react";
import { MediaRow } from "../shared/MediaRow";

export function Top10Row({ items, ...rest }: ComponentProps<typeof MediaRow>) {
  return <MediaRow {...rest} ranked items={items.slice(0, 10)} />;
}

export default Top10Row;
