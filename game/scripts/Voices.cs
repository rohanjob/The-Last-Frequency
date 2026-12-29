using System;
using System.IO;
using System.Speech.Synthesis;
using System.Web.Script.Serialization;
using System.Collections.Generic;
class Voices {
 static void Main(){
 var lines=new JavaScriptSerializer().Deserialize<Dictionary<string,string[]>>(File.ReadAllText("game/scripts/dialogue.json"));
 Directory.CreateDirectory("game/public/voices");
 using(var v=new SpeechSynthesizer()){
 foreach(var row in lines){
 if(!System.Text.RegularExpressions.Regex.IsMatch(row.Key,"^[a-z0-9]+$"))throw new Exception();
 v.SelectVoice(row.Value[0]=="i"?"Microsoft Zira Desktop":"Microsoft David Desktop");
 v.Rate=row.Value[0]=="v"?1:0;
 v.SetOutputToWaveFile("game/public/voice-"+row.Key+".wav");
 v.Speak(row.Value[1].Replace("“","").Replace("”","").Replace("’","'").Replace("•",",").Replace("MHz","megahertz"));
 v.SetOutputToNull();
 }
 }
 Console.WriteLine(lines.Count);
 }
}
