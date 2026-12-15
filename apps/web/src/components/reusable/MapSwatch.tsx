import { Box } from "@mui/material";
import { MAP_HALO_COLOR } from "@/config/mapStyles";

interface MapSwatchProps {
  color: string;
}

export const MapSwatch: React.FC<MapSwatchProps> = ({ color }) => (
  <Box
    aria-hidden
    component="span"
    sx={{
      display: "inline-block",
      flexShrink: 0,
      width: 14,
      height: 14,
      boxSizing: "border-box",
      borderRadius: "50%",
      backgroundColor: color,
      border: `2px solid ${MAP_HALO_COLOR}`,
    }}
  />
);
