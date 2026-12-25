P=com.snowflake.app
report() { # $1 = название этапа
  sleep 25
  pid=$(adb shell pidof $P | tr -d '\r')
  crash=$(adb logcat -b crash -d | grep -v '^---' | sed 's/^.*AndroidRuntime: //' | head -40)
  msg="pid=${pid:-none}"$'\n'"$crash"
  msg=${msg//'%'/'%25'}; msg=${msg//$'\r'/}; msg=${msg//$'\n'/'%0A'}
  echo "::notice title=$1::$msg"
  adb logcat -b all -c
}
start() { adb shell am start -n $P/.MainActivity; }
adb install /tmp/old.apk; start; report "old-first-start"
adb shell am force-stop $P
adb install -r /tmp/new.apk; start; report "new-after-upgrade"
adb shell pm clear $P; start; report "new-clean-install"
