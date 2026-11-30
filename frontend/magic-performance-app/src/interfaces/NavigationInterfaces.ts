// Interfaces for Navigation components
export interface BottomNavBarProps {
  value: number;
  onChange: (event: React.SyntheticEvent, newValue: number) => void;
}