export interface BoundsSemantics
{
  readonly coordinateSpace: "root-user-space";
  readonly source: "canonical-geometry";
  readonly includes: {
    readonly fill: boolean;
    readonly stroke: boolean;
    readonly markers: boolean;
    readonly filters: boolean;
  };
}
