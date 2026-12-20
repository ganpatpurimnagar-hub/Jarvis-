package com.jishantgoswami.jarvisai

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Navy = Color(0xFF071426)
private val Panel = Color(0xFF10243B)
private val Cyan = Color(0xFF39C6FF)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { JarvisApp() }
    }
}

@Composable
private fun JarvisApp() {
    var input by remember { mutableStateOf("") }
    var messages by remember { mutableStateOf(listOf("JARVIS AI is ready. Add your AI provider in Settings to enable connected AI responses.")) }
    var settingsOpen by remember { mutableStateOf(false) }
    var apiKey by remember { mutableStateOf("") }
    MaterialTheme(colorScheme = darkColorScheme(primary = Cyan, background = Navy, surface = Panel)) {
        Surface(Modifier.fillMaxSize(), color = Navy) {
            Column(Modifier.fillMaxSize().padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Column {
                        Text("JARVIS AI", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                        Text("Made in Rajasthan, India", color = Cyan, fontSize = 11.sp)
                    }
                    TextButton(onClick = { settingsOpen = !settingsOpen }) { Text("SETTINGS", color = Cyan) }
                }
                Spacer(Modifier.height(18.dp))
                if (settingsOpen) {
                    Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.padding(16.dp)) {
                            Text("AI Provider Setup", color = Color.White, fontWeight = FontWeight.Bold)
                            Text("API key is kept only in this screen for this starter build; secure encrypted storage and provider calls are not yet implemented.", color = Color.LightGray, fontSize = 12.sp)
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(value = apiKey, onValueChange = { apiKey = it }, label = { Text("Your API key") }, modifier = Modifier.fillMaxWidth())
                        }
                    }
                } else {
                    Card(Modifier.weight(1f).fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                        LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(messages) { message ->
                                Text(message, color = Color.White, modifier = Modifier.fillMaxWidth().background(Color(0xFF18334F), RoundedCornerShape(14.dp)).padding(14.dp))
                            }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(value = input, onValueChange = { input = it }, modifier = Modifier.weight(1f), placeholder = { Text("Ask JARVIS...") }, maxLines = 3)
                        Spacer(Modifier.width(8.dp))
                        Button(onClick = { if (input.isNotBlank()) { messages = messages + "You: " + input.trim() + "\nJARVIS: Native chat UI is active. Connect an AI backend to receive generated answers."; input = "" } }) { Text("SEND") }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Text("JARVIS AI • Version 1.0.0", color = Color.Gray, fontSize = 11.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
            }
        }
    }
}
