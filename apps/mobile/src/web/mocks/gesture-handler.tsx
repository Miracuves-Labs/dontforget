import React from 'react';

// Mock for react-native-gesture-handler
export enum State {
  UNDETERMINED = 0,
  FAILED = 1,
  BEGAN = 2,
  CANCELLED = 3,
  ACTIVE = 4,
  END = 5,
}

export enum Directions {
  RIGHT = 1,
  LEFT = 2,
  HORIZONTAL = 3,
  VERTICAL = 4,
  UP = 8,
  DOWN = 16,
}

export type SwipeableProps = {
  children?: React.ReactNode;
  friction?: number;
  overshootFriction?: number;
  overshootLeft?: boolean;
  overshootRight?: boolean;
  leftThreshold?: number;
  rightThreshold?: number;
  onSwipeableLeftOpen?: () => void;
  onSwipeableRightOpen?: () => void;
  onSwipeableOpen?: () => void;
  onSwipeableClose?: () => void;
  onSwipeableLeftActionPress?: () => void;
  onSwipeableRightActionPress?: () => void;
  renderLeftActions?: (progress: any, dragX: any) => React.ReactNode;
  renderRightActions?: (progress: any, dragX: any) => React.ReactNode;
  leftActivationValue?: number;
  leftActionValue?: number;
  rightActivationValue?: number;
  rightActionValue?: number;
  closeOnPress?: boolean;
  disabled?: boolean;
  useNativeAnimations?: boolean;
};

export const Swipeable: React.FC<SwipeableProps> = ({ children }) => {
  return <>{children}</>;
};

(Swipeable as any).close = () => {};
(Swipeable as any).openLeft = () => {};
(Swipeable as any).openRight = () => {};

export const GestureHandlerRootView = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const gestureHandlerRootHOC = (component: React.ComponentType) => component;

export default Swipeable;