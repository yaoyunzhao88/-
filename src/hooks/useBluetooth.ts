import { useState, useCallback, useRef, useEffect } from 'react';

// UUIDs matching the ESP32 code (must be lowercase for Web Bluetooth API)
const SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const TX_CHARACTERISTIC_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

interface UseBluetoothReturn {
  isConnected: boolean;
  currentValue: number | null;
  lastUpdate: number;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

export function useBluetooth(onData?: (val: number, timestamp: number) => void): UseBluetoothReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [currentValue, setCurrentValue] = useState<number | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  
  const deviceRef = useRef<BluetoothDevice | null>(null);
  const bufferRef = useRef<string>('');
  
  // Use ref to keep the latest callback without re-binding event listeners
  const onDataRef = useRef(onData);
  useEffect(() => {
    onDataRef.current = onData;
  }, [onData]);

  const handleCharacteristicValueChanged = (event: Event) => {
    const target = event.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;
    if (!value) return;

    const decoder = new TextDecoder('utf-8');
    const newText = decoder.decode(value);
    bufferRef.current += newText;

    // Process lines separated by \n
    const lines = bufferRef.current.split('\n');
    bufferRef.current = lines.pop() || '';

    const now = Date.now();
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (trimmed) {
        const val = parseFloat(trimmed);
        if (!isNaN(val)) {
          setCurrentValue(val);
          setLastUpdate(now);
          if (onDataRef.current) {
            onDataRef.current(val, now);
          }
        }
      }
    });
  };

  const onDisconnected = () => {
    setIsConnected(false);
    deviceRef.current = null;
    setError('设备已断开连接 (Bluetooth Disconnected)');
  };

  const connect = useCallback(async () => {
    try {
      setError(null);
      // Ensure Web Bluetooth is available
      if (!navigator.bluetooth) {
        throw new Error('此浏览器不支持 Web Bluetooth API。请使用安卓系统中的 Chrome 浏览器。');
      }

      console.log('Requesting Bluetooth Device...');
      const device = await navigator.bluetooth.requestDevice({
        // ESP32代码中没有将 UUID 放入广播包中，所以根据 UUID 过滤会找不到设备。
        // 改为扫描所有设备，并通过 optionalServices 声明我们要用的 UUID：
        acceptAllDevices: true,
        optionalServices: [SERVICE_UUID]
      });

      device.addEventListener('gattserverdisconnected', onDisconnected);
      deviceRef.current = device;

      console.log('Connecting to GATT Server...');
      const server = await device.gatt?.connect();
      if (!server) throw new Error('无法连接到 GATT 服务器');

      console.log('Getting Service...');
      const service = await server.getPrimaryService(SERVICE_UUID);

      console.log('Getting Characteristic...');
      const characteristic = await service.getCharacteristic(TX_CHARACTERISTIC_UUID);

      console.log('Starting Notifications...');
      await characteristic.startNotifications();
      characteristic.addEventListener('characteristicvaluechanged', handleCharacteristicValueChanged);

      setIsConnected(true);
      setError(null);
      console.log('Bluetooth Connected!');
    } catch (err: any) {
      console.error('Bluetooth Connection Error:', err);
      setIsConnected(false);
      
      // Provide user-friendly error messages
      if (err.name === 'NotFoundError') {
        setError('未找到设备或已取消选择。');
      } else if (err.name === 'SecurityError') {
        setError('安全错误：请确保网站运行在 HTTPS 下。');
      } else {
        setError(err.message || '连接失败，请重试。');
      }
    }
  }, []);

  const disconnect = useCallback(() => {
    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    }
  }, []);

  return { isConnected, currentValue, error, connect, disconnect };
}
