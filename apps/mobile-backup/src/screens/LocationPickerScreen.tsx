/**
 * LocationPickerScreen - Location-based reminder creation interface
 * 
 * Features:
 * - Simple coordinate input interface (lat/lng)
 * - Current location detection
 * - Radius selection (50m - 1000m)
 * - Active/inactive region status
 * - Integration with LocationService
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import type { StackScreenProps } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/types';
import { locationService } from '../services/LocationService';
import { contextPermissionManager } from '../services/ContextPermissionManager';
import type { LocationRegion } from '../services/LocationService';

type Props = StackScreenProps<RootStackParamList, 'LocationPicker'>;

interface LocationInput {
  latitude: string;
  longitude: string;
  radius: number;
  label: string;
}

const RADIUS_OPTIONS = [
  { value: 50, label: '50m - Very close' },
  { value: 100, label: '100m - Nearby' },
  { value: 200, label: '200m - Default' },
  { value: 500, label: '500m - Area' },
  { value: 1000, label: '1000m - Large area' },
];

export function LocationPickerScreen({ navigation, route }: Props) {
  const { taskId, onLocationSelected } = route.params;
  
  const [locationInput, setLocationInput] = useState<LocationInput>({
    latitude: '',
    longitude: '',
    radius: 200,
    label: '',
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [monitoredRegions, setMonitoredRegions] = useState<LocationRegion[]>([]);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);

  useEffect(() => {
    checkPermissionsAndLoadRegions();
  }, []);

  const checkPermissionsAndLoadRegions = async () => {
    try {
      // Check permissions
      const permissions = await contextPermissionManager.checkAllPermissions();
      if (permissions.success) {
        setHasLocationPermission(permissions.data.location.canUseGeofencing);
        
        if (permissions.data.location.canUseGeofencing) {
          // Load monitored regions
          const regions = locationService.getMonitoredRegions();
          setMonitoredRegions(regions);
        }
      }
    } catch (err) {
      console.error('Failed to check permissions:', err);
    }
  };

  const getCurrentLocation = async () => {
    if (!hasLocationPermission) {
      contextPermissionManager.showPermissionRationale('location');
      return;
    }

    setIsLoading(true);
    try {
      const result = await locationService.getCurrentLocation();
      if (result.success) {
        setCurrentLocation(result.data);
        setLocationInput(prev => ({
          ...prev,
          latitude: result.data.latitude.toFixed(6),
          longitude: result.data.longitude.toFixed(6),
        }));
      } else {
        Alert.alert('Error', 'Failed to get current location. Please enter coordinates manually.');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to get current location.');
    } finally {
      setIsLoading(false);
    }
  };

  const validateInput = (): boolean => {
    const lat = parseFloat(locationInput.latitude);
    const lng = parseFloat(locationInput.longitude);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      Alert.alert('Invalid Input', 'Latitude must be between -90 and 90');
      return false;
    }

    if (isNaN(lng) || lng < -180 || lng > 180) {
      Alert.alert('Invalid Input', 'Longitude must be between -180 and 180');
      return false;
    }

    if (!locationInput.label.trim()) {
      Alert.alert('Invalid Input', 'Please enter a location label');
      return false;
    }

    return true;
  };

  const handleSaveLocation = () => {
    if (!validateInput()) return;

    const latitude = parseFloat(locationInput.latitude);
    const longitude = parseFloat(locationInput.longitude);

    const locationData = {
      latitude,
      longitude,
      radius: locationInput.radius,
      label: locationInput.label.trim(),
    };

    // Call the callback to pass location data back
    if (onLocationSelected) {
      onLocationSelected(locationData);
    }

    navigation.goBack();
  };

  const requestLocationPermission = async () => {
    const result = await contextPermissionManager.requestFeaturePermissions('location');
    if (result.success && result.data) {
      setHasLocationPermission(true);
      await checkPermissionsAndLoadRegions();
    }
  };

  const renderPermissionPrompt = () => (
    <View style={styles.permissionPrompt}>
      <Text style={styles.permissionTitle}>📍 Location Permission Required</Text>
      <Text style={styles.permissionDescription}>
        To create location-based reminders, we need access to your location.
        This allows you to get reminders when you arrive at specific places.
      </Text>
      
      <TouchableOpacity
        style={styles.primaryButton}
        onPress={requestLocationPermission}
      >
        <Text style={styles.primaryButtonText}>Grant Location Permission</Text>
      </TouchableOpacity>
      
      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.secondaryButtonText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );

  const renderMonitoredRegions = () => {
    if (monitoredRegions.length === 0) return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Active Regions ({monitoredRegions.length}/20)</Text>
        {monitoredRegions.slice(0, 5).map((region, index) => (
          <View key={region.id} style={styles.regionItem}>
            <View style={styles.regionStatus}>
              <Text style={region.isActive ? styles.statusActive : styles.statusInactive}>
                {region.isActive ? '🟢' : '🔴'}
              </Text>
            </View>
            <View style={styles.regionInfo}>
              <Text style={styles.regionCoords}>
                {region.latitude.toFixed(4)}, {region.longitude.toFixed(4)}
              </Text>
              <Text style={styles.regionRadius}>{region.radius}m radius</Text>
            </View>
          </View>
        ))}
        {monitoredRegions.length > 5 && (
          <Text style={styles.moreRegionsText}>
            And {monitoredRegions.length - 5} more regions...
          </Text>
        )}
      </View>
    );
  };

  if (!hasLocationPermission) {
    return (
      <ScrollView style={styles.container}>
        {renderPermissionPrompt()}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>📍 Location Reminder</Text>
        <Text style={styles.subtitle}>
          Choose a location where you want to be reminded
        </Text>
      </View>

      {renderMonitoredRegions()}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Location Details</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Location Label</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g., Home, Work, Grocery Store"
            value={locationInput.label}
            onChangeText={(text) => setLocationInput(prev => ({ ...prev, label: text }))}
          />
        </View>

        <View style={styles.coordinateRow}>
          <View style={styles.coordinateInput}>
            <Text style={styles.inputLabel}>Latitude</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., 37.7749"
              value={locationInput.latitude}
              onChangeText={(text) => setLocationInput(prev => ({ ...prev, latitude: text }))}
              keyboardType="numeric"
            />
          </View>
          
          <View style={styles.coordinateInput}>
            <Text style={styles.inputLabel}>Longitude</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., -122.4194"
              value={locationInput.longitude}
              onChangeText={(text) => setLocationInput(prev => ({ ...prev, longitude: text }))}
              keyboardType="numeric"
            />
          </View>
        </View>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={getCurrentLocation}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#007AFF" />
          ) : (
            <>
              <Text style={styles.locationButtonText}>📍 Use Current Location</Text>
            </>
          )}
        </TouchableOpacity>

        {currentLocation && (
          <View style={styles.currentLocationInfo}>
            <Text style={styles.currentLocationText}>
              Current: {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Detection Radius</Text>
        <Text style={styles.sectionDescription}>
          How close you need to be to trigger the reminder
        </Text>
        
        {RADIUS_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.radiusOption,
              locationInput.radius === option.value && styles.radiusOptionSelected,
            ]}
            onPress={() => setLocationInput(prev => ({ ...prev, radius: option.value }))}
          >
            <View style={styles.radiusCircle}>
              <View style={[
                styles.radiusCircleInner,
                locationInput.radius === option.value && styles.radiusCircleInnerSelected,
              ]} />
            </View>
            <Text style={[
              styles.radiusOptionText,
              locationInput.radius === option.value && styles.radiusOptionTextSelected,
            ]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleSaveLocation}
        >
          <Text style={styles.primaryButtonText}>Save Location</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e8ed',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#657786',
  },
  section: {
    backgroundColor: 'white',
    marginTop: 12,
    padding: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e1e8ed',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#657786',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e1e8ed',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: 'white',
  },
  coordinateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  coordinateInput: {
    flex: 0.48,
  },
  locationButton: {
    backgroundColor: '#f0f8ff',
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  locationButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
  },
  currentLocationInfo: {
    backgroundColor: '#f0f8ff',
    padding: 8,
    borderRadius: 6,
  },
  currentLocationText: {
    fontSize: 12,
    color: '#007AFF',
    textAlign: 'center',
  },
  radiusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  radiusOptionSelected: {
    backgroundColor: '#f0f8ff',
  },
  radiusCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#d1d9e0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radiusCircleInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },
  radiusCircleInnerSelected: {
    backgroundColor: '#007AFF',
  },
  radiusOptionText: {
    fontSize: 16,
    color: '#1a1a1a',
  },
  radiusOptionTextSelected: {
    color: '#007AFF',
    fontWeight: '500',
  },
  regionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 6,
    marginBottom: 8,
  },
  regionStatus: {
    marginRight: 12,
  },
  statusActive: {
    fontSize: 16,
  },
  statusInactive: {
    fontSize: 16,
  },
  regionInfo: {
    flex: 1,
  },
  regionCoords: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1a1a1a',
  },
  regionRadius: {
    fontSize: 12,
    color: '#657786',
  },
  moreRegionsText: {
    fontSize: 12,
    color: '#657786',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 8,
  },
  buttonContainer: {
    padding: 20,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#d1d9e0',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#657786',
    fontSize: 16,
    fontWeight: '500',
  },
  permissionPrompt: {
    padding: 40,
    alignItems: 'center',
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  permissionDescription: {
    fontSize: 16,
    color: '#657786',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
});