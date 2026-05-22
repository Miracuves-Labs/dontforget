/**
 * VoiceService - Speech-to-text for quick reminder creation
 * 
 * Features:
 * - In-app dictation using device speech recognition
 * - Cross-platform support (iOS/Android)
 * - Integration with existing NLP pipeline
 * - Permission handling with graceful degradation
 * - Error handling and retry logic
 */

import Voice from '@react-native-voice/voice';
import { Platform } from 'react-native';
import { PERMISSIONS, RESULTS, check, request } from 'react-native-permissions';
import type { Result } from '@dontforget/shared';
import { success, error, DatabaseError } from '@dontforget/shared';

export interface VoicePermissionStatus {
  microphone: 'granted' | 'denied' | 'blocked' | 'unavailable';
  speechRecognition: 'granted' | 'denied' | 'blocked' | 'unavailable';
  canUseVoice: boolean;
}

export interface VoiceRecognitionResult {
  transcript: string;
  confidence?: number;
  alternatives?: string[];
}

export interface VoiceRecognitionOptions {
  language?: string;
  maxResults?: number;
  partialResults?: boolean;
}

export type VoiceState = 'idle' | 'listening' | 'processing' | 'error';

export class VoiceService {
  private static instance: VoiceService | null = null;
  private static readonly LISTENING_TIMEOUT_MS = 45_000;
  private state: VoiceState = 'idle';
  private currentTranscript: string = '';
  private isInitialized = false;
  private listeningTimeout: ReturnType<typeof setTimeout> | null = null;

  // Event callbacks
  private onVoiceStart: (() => void) | undefined = undefined;
  private onVoiceEnd: (() => void) | undefined = undefined;
  private onSpeechResults: ((result: VoiceRecognitionResult) => void) | undefined = undefined;
  private onSpeechError: ((error: string) => void) | undefined = undefined;
  private onPartialResults: ((partialTranscript: string) => void) | undefined = undefined;

  private constructor() {}

  public static getInstance(): VoiceService {
    if (!VoiceService.instance) {
      VoiceService.instance = new VoiceService();
    }
    return VoiceService.instance;
  }

  /**
   * Initialize the voice service
   */
  public async initialize(): Promise<Result<void>> {
    if (this.isInitialized) {
      return success(undefined);
    }

    try {
      console.log('🎤 Initializing VoiceService...');

      // Set up voice event listeners
      Voice.onSpeechStart = this.handleSpeechStart.bind(this);
      Voice.onSpeechEnd = this.handleSpeechEnd.bind(this);
      Voice.onSpeechResults = this.handleSpeechResults.bind(this);
      Voice.onSpeechError = this.handleSpeechError.bind(this);
      Voice.onSpeechPartialResults = this.handleSpeechPartialResults.bind(this);

      // Check availability
      const isAvailable = await Voice.isAvailable();
      if (!isAvailable) {
        console.warn('⚠️ Voice recognition not available on this device');
        return error(new DatabaseError('Voice recognition not available'));
      }

      this.isInitialized = true;
      console.log('✅ VoiceService initialized successfully');
      return success(undefined);
    } catch (err) {
      console.error('❌ Failed to initialize VoiceService:', err);
      return error(new DatabaseError('Voice service initialization failed', err as Error));
    }
  }

  /**
   * Check voice permissions
   */
  public async checkPermissions(): Promise<VoicePermissionStatus> {
    try {
      let microphonePermission: 'granted' | 'denied' | 'blocked' | 'unavailable' = 'unavailable';
      let speechRecognitionPermission: 'granted' | 'denied' | 'blocked' | 'unavailable' = 'unavailable';

      if (Platform.OS === 'ios') {
        const micStatus = await check(PERMISSIONS.IOS.MICROPHONE);
        const speechStatus = await check(PERMISSIONS.IOS.SPEECH_RECOGNITION);
        
        microphonePermission = this.mapPermissionResult(micStatus);
        speechRecognitionPermission = this.mapPermissionResult(speechStatus);
      } else if (Platform.OS === 'android') {
        const micStatus = await check(PERMISSIONS.ANDROID.RECORD_AUDIO);
        
        microphonePermission = this.mapPermissionResult(micStatus);
        // Android doesn't require separate speech recognition permission
        speechRecognitionPermission = microphonePermission;
      }

      const canUseVoice = microphonePermission === 'granted' && speechRecognitionPermission === 'granted';

      return {
        microphone: microphonePermission,
        speechRecognition: speechRecognitionPermission,
        canUseVoice,
      };
    } catch (err) {
      console.error('Failed to check voice permissions:', err);
      return {
        microphone: 'unavailable',
        speechRecognition: 'unavailable',
        canUseVoice: false,
      };
    }
  }

  /**
   * Request voice permissions
   */
  public async requestPermissions(): Promise<Result<VoicePermissionStatus>> {
    try {
      console.log('🎤 Requesting voice permissions...');

      let microphoneGranted = false;
      let speechRecognitionGranted = false;

      if (Platform.OS === 'ios') {
        // Request microphone permission
        const micResult = await request(PERMISSIONS.IOS.MICROPHONE);
        microphoneGranted = micResult === RESULTS.GRANTED;

        // Request speech recognition permission
        const speechResult = await request(PERMISSIONS.IOS.SPEECH_RECOGNITION);
        speechRecognitionGranted = speechResult === RESULTS.GRANTED;
      } else if (Platform.OS === 'android') {
        // Request record audio permission
        const micResult = await request(PERMISSIONS.ANDROID.RECORD_AUDIO);
        microphoneGranted = micResult === RESULTS.GRANTED;
        speechRecognitionGranted = microphoneGranted;
      }

      const finalStatus = await this.checkPermissions();
      return success(finalStatus);
    } catch (err) {
      console.error('Failed to request voice permissions:', err);
      return error(new DatabaseError('Voice permission request failed', err as Error));
    }
  }

  /**
   * Start voice recognition
   */
  public async startListening(options: VoiceRecognitionOptions = {}): Promise<Result<void>> {
    if (!this.isInitialized) {
      return error(new DatabaseError('Voice service not initialized'));
    }

    if (this.state === 'listening' || this.state === 'processing') {
      return error(new DatabaseError('Voice recognition already in progress'));
    }

    try {
      // Check permissions
      const permissions = await this.checkPermissions();
      if (!permissions.canUseVoice) {
        if (permissions.microphone === 'blocked' || permissions.speechRecognition === 'blocked') {
          return error(
            new DatabaseError(
              'Voice permissions are blocked. Please enable microphone and speech recognition in device settings.',
            ),
          );
        }
        return error(new DatabaseError('Voice permissions not granted'));
      }

      // Set options
      const voiceOptions = {
        locale: options.language || 'en-US',
        maxResults: options.maxResults || 5,
        partialResults: options.partialResults ?? true,
      };

      console.log('🎤 Starting voice recognition...');
      await Voice.start(voiceOptions.locale, voiceOptions);

      this.state = 'listening';
      this.currentTranscript = '';
      this.startListeningTimeout();

      return success(undefined);
    } catch (err) {
      console.error('Failed to start voice recognition:', err);
      this.state = 'error';
      return error(new DatabaseError('Failed to start voice recognition', err as Error));
    }
  }

  /**
   * Stop voice recognition
   */
  public async stopListening(): Promise<Result<void>> {
    try {
      if (this.state === 'listening') {
        console.log('🎤 Stopping voice recognition...');
        await Voice.stop();
        this.state = 'processing';
        this.clearListeningTimeout();
      }
      return success(undefined);
    } catch (err) {
      console.error('Failed to stop voice recognition:', err);
      this.state = 'error';
      return error(new DatabaseError('Failed to stop voice recognition', err as Error));
    }
  }

  /**
   * Cancel voice recognition
   */
  public async cancelListening(): Promise<Result<void>> {
    try {
      if (this.state === 'listening' || this.state === 'processing') {
        console.log('🎤 Cancelling voice recognition...');
        await Voice.cancel();
        this.state = 'idle';
        this.currentTranscript = '';
        this.clearListeningTimeout();
      }
      return success(undefined);
    } catch (err) {
      console.error('Failed to cancel voice recognition:', err);
      this.state = 'error';
      return error(new DatabaseError('Failed to cancel voice recognition', err as Error));
    }
  }

  /**
   * Get current state
   */
  public getState(): VoiceState {
    return this.state;
  }

  /**
   * Get current transcript
   */
  public getCurrentTranscript(): string {
    return this.currentTranscript;
  }

  /**
   * Set event callbacks
   */
  public setCallbacks(callbacks: {
    onVoiceStart?: () => void;
    onVoiceEnd?: () => void;
    onSpeechResults?: (result: VoiceRecognitionResult) => void;
    onSpeechError?: (error: string) => void;
    onPartialResults?: (partialTranscript: string) => void;
  }): void {
    this.onVoiceStart = callbacks.onVoiceStart;
    this.onVoiceEnd = callbacks.onVoiceEnd;
    this.onSpeechResults = callbacks.onSpeechResults;
    this.onSpeechError = callbacks.onSpeechError;
    this.onPartialResults = callbacks.onPartialResults;
  }

  /**
   * Clear callbacks
   */
  public clearCallbacks(): void {
    this.onVoiceStart = undefined;
    this.onVoiceEnd = undefined;
    this.onSpeechResults = undefined;
    this.onSpeechError = undefined;
    this.onPartialResults = undefined;
  }

  /**
   * Destroy voice service (cleanup)
   */
  public async destroy(): Promise<void> {
    try {
      if (this.state === 'listening' || this.state === 'processing') {
        await Voice.cancel();
      }

      // Remove listeners
      Voice.removeAllListeners();
      this.clearCallbacks();

      this.state = 'idle';
      this.currentTranscript = '';
      this.clearListeningTimeout();
      this.isInitialized = false;
      
      console.log('🎤 VoiceService destroyed');
    } catch (err) {
      console.error('Failed to destroy VoiceService:', err);
    }
  }

  // Private methods

  private mapPermissionResult(result: string): 'granted' | 'denied' | 'blocked' | 'unavailable' {
    switch (result) {
      case RESULTS.GRANTED:
        return 'granted';
      case RESULTS.DENIED:
        return 'denied';
      case RESULTS.BLOCKED:
        return 'blocked';
      default:
        return 'unavailable';
    }
  }

  private handleSpeechStart(): void {
    console.log('🎤 Speech recognition started');
    this.state = 'listening';
    this.startListeningTimeout();
    this.onVoiceStart?.();
  }

  private handleSpeechEnd(): void {
    console.log('🎤 Speech recognition ended');
    if (this.state !== 'error') {
      this.state = 'idle';
    }
    this.clearListeningTimeout();
    this.onVoiceEnd?.();
  }

  private handleSpeechResults(event: any): void {
    console.log('🎤 Speech results received:', event.value);
    
    if (event.value && event.value.length > 0) {
      const transcript = event.value[0];
      this.currentTranscript = transcript;

      const result: VoiceRecognitionResult = {
        transcript,
        confidence: event.confidence?.[0],
        alternatives: event.value.slice(1),
      };

      this.state = 'idle';
      this.clearListeningTimeout();
      this.onSpeechResults?.(result);
    }
  }

  private handleSpeechError(event: any): void {
    console.error('🎤 Speech recognition error:', event.error);
    this.state = 'error';
    
    const errorMessage = this.getErrorMessage(event.error?.code || event.error?.message || 'Unknown error');
    this.onSpeechError?.(errorMessage);
    this.clearListeningTimeout();

    // Reset to idle after error
    setTimeout(() => {
      if (this.state === 'error') {
        this.state = 'idle';
      }
    }, 1000);
  }

  private handleSpeechPartialResults(event: any): void {
    if (event.value && event.value.length > 0) {
      const partialTranscript = event.value[0];
      console.log('🎤 Partial results:', partialTranscript);
      this.onPartialResults?.(partialTranscript);
    }
  }

  private getErrorMessage(errorCode: string): string {
    switch (errorCode) {
      case 'audio':
        return 'Audio recording error. Please check your microphone.';
      case 'network':
        return 'Network error. Please check your internet connection.';
      case 'permission':
        return 'Microphone permission denied. Please enable it in settings.';
      case 'recognizer_busy':
        return 'Speech recognizer is busy. Please try again.';
      case 'no_match':
        return 'No speech was recognized. Please try again.';
      case 'insufficient_permissions':
        return 'Insufficient permissions for speech recognition.';
      default:
        return 'Speech recognition failed. Please try again.';
    }
  }

  private startListeningTimeout(): void {
    this.clearListeningTimeout();

    this.listeningTimeout = setTimeout(() => {
      if (this.state === 'listening') {
        void this.stopListening();
      }
    }, VoiceService.LISTENING_TIMEOUT_MS);
  }

  private clearListeningTimeout(): void {
    if (this.listeningTimeout) {
      clearTimeout(this.listeningTimeout);
      this.listeningTimeout = null;
    }
  }
}

// Export singleton instance
export const voiceService = VoiceService.getInstance();