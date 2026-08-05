public class TestJIT {

    public static void main(String[] args) {

        for(int i=0;i<10000000;i++){
            sum(i);
        }

    }

    static int sum(int i){
        return i + 1;
    }
}