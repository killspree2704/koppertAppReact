import React from 'react';
import { StatusBar, StyleSheet, useColorScheme, View, Text, TouchableOpacity, Dimensions } from 'react-native';
import Video from 'react-native-video';

const { width, height } = Dimensions.get('window');

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} translucent={true} backgroundColor="transparent" />
      
      {/* Video de fondo que cubre toda la pantalla */}
      <Video
        source={require('./KOPPERTAPP/VIDEO/KOPPERTVIDEO.mp4')} // Asegúrate de tener el video en tu proyecto
        style={styles.backgroundVideo}
        muted={true}
        repeat={true}
        resizeMode="cover"
        paused={false}
      />
      
      {/* Overlay oscuro semi-transparente */}
      <View style={styles.overlay} />
      
      {/* Contenido superpuesto */}
      <View style={styles.content}>
        {/* Texto de bienvenida */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>Bienvenido</Text>
          <Text style={styles.subtitle}>Presiona el botón para comenzar</Text>
        </View>
        
        {/* Botón de comenzar */}
        <TouchableOpacity style={styles.startButton} activeOpacity={0.8}>
          <Text style={styles.buttonText}>Comenzar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  backgroundVideo: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: width,
    height: height,
  },
  // ... (el resto de tus estilos permanece igual)
});

export default App;